import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { io, type Socket } from 'socket.io-client'
import { apply, clean, fill, GameError, redact, text } from '../src/shared/engine.ts'
import { loadGame } from '../src/shared/games/index.ts'
import type { Action, Player, RoomView } from '../src/shared/types.ts'
import { ipKey, limiter } from '../src/server/limit.ts'
import { validate } from '../src/server/packs.ts'
import { cleanup, restore, rooms, VERSION, type Room } from '../src/server/rooms.ts'

process.env.HOST_GRACE_MS = '300' // read when the server module loads
const { http, start } = await import('../src/server/index.ts')

const P: Player[] = ['Alice', 'Bob', 'Chloé'].map((name, i) => ({ id: name[0].toLowerCase(), name, color: i }))
async function play(id: string, opts: Record<string, unknown> = {}) {
  const def = await loadGame(id)
  let s: any = def.setup(P, opts, { used: new Set<string>(), custom: [], customOnly: false })
  return {
    get s() {
      return s
    },
    act(a: Omit<Action, 'step'>, by = 'a') {
      s = apply(def, s, { ...a, step: s.step } as Action, by)
      return s
    },
  }
}

// ---------- shared engine and games ----------

test('La Jauge: the average is not sent before the target has guessed', async () => {
  const g = await play('jauge', { rounds: 1 })
  const t = g.s.target
  for (const p of P) if (p.id !== t) g.act({ t: 'rate', v: 80 }, p.id)
  assert.equal(g.s.phase, 'guess')
  assert.equal((redact(g.s, t) as any).avg, 0)
  g.act({ t: 'guess', v: 80 }, t)
  assert.equal((redact(g.s, t) as any).avg, 80)
})

test('redact drops `used`, which would give away the secret line of each round', async () => {
  const g = await play('classement', { rounds: 2 })
  assert.ok(g.s.used.length)
  assert.equal(redact(g.s, 'b').used, undefined)
  const m = await play('marathon', { rounds: 3 })
  const v = redact(m.s, 'b')
  assert.equal(v.used, undefined)
  assert.equal(v.sub!.used, undefined)
})

test('Pile Poil: a guess outside the remaining range is refused, so guesses are bounded', async () => {
  const g = await play('pilepoil', { rounds: 1, mode: 'plusmoins' })
  g.act({ t: 'pick', n: 20 }, g.s.master)
  g.act({ t: 'guess', v: 1 }, g.s.guesser)
  assert.throws(() => g.act({ t: 'guess', v: 1 }, g.s.guesser), GameError)
  assert.equal(g.s.guesses.length, 1)
})

test('spectators cannot act in Pile Poil, Télépathie or La Roue', async () => {
  const e = await play('pilepoil', { rounds: 1, mode: 'echelle' })
  for (const p of P) e.act({ t: 'ack' }, p.id)
  assert.throws(() => e.act({ t: 'order', ids: P.map((p) => p.id) }, 'intrus'), GameError)

  const t = await play('telepathie', { rounds: 1 })
  P.forEach((p, i) => t.act({ t: 'answer', text: ['chat', 'chien', 'chien'][i] }, p.id))
  assert.throws(() => t.act({ t: 'merge', a: 0, b: 1 }, 'intrus'), GameError)
  assert.throws(() => t.act({ t: 'merge', a: 0, b: '0' }), GameError) // used to delete group 0
  assert.throws(() => t.act({ t: 'merge', a: '__proto__', b: 0 }), GameError)
  assert.equal(t.s.groups.length, 2)
  t.act({ t: 'merge', a: 0, b: 1 })
  assert.equal(t.s.groups[0].members.length, 3)

  const r = await play('roue')
  assert.throws(() => r.act({ t: 'finish' }, 'intrus'), GameError)
})

test('typed text: no control chars, no half emoji, "$" patterns in names stay literal', () => {
  assert.equal(clean('a\u0000b\n', 20), 'a b')
  assert.equal(clean('a'.repeat(19) + '😀', 20), 'a'.repeat(19) + '😀')
  assert.equal(clean('a\ud83d', 20), 'a')
  assert.equal(clean(42, 20), '')
  assert.equal(text(' x\u0000 ', 5), 'x')
  assert.equal(fill('AVANT {joueur} APRES', '$`$&'), 'AVANT $`$& APRES')
  const p = validate({ kind: 'prompts', gameId: 'copain', name: 'n\u0000om', items: ['a\u0000', '\u0000', 7] })
  assert.deepEqual([p.name, p.items], ['n om', ['a']])
  assert.throws(() => validate({ kind: 'prompts', gameId: '__proto__', name: 'x', items: ['a'] }))
})

// ---------- rooms: restore, purge, limits ----------

const room = (over: Partial<Room> = {}): Room => ({ code: 'ZZZZ', hostId: 'h', players: [{ id: 'h', name: 'H', color: 0, connected: true }], tokens: {}, totals: { h: 0 }, used: [], game: null, updatedAt: Date.now(), v: VERSION, ...over })

test('restore ignores corrupt snapshots and drops games saved by another version', () => {
  for (const bad of [null, 'x', [], {}, { ...room(), players: 'oops' }, { ...room(), players: [null] }, { ...room(), tokens: null }, { ...room(), game: { id: 'jauge' } }])
    assert.equal(restore(bad), null)
  const game = { id: 'jauge', opts: {}, state: { phase: 'rate' }, pending: { players: [], secret: false } } as any
  assert.equal(restore(room({ game }))!.game, game)
  const old = restore(room({ game, v: 1 }))!
  assert.equal(old.game, null)
  assert.equal(old.players[0].connected, false)
  assert.ok(old.hostLeftAt)
})

test('cleanup: never-used rooms go after 1 h, rooms with scores are kept 24 h', () => {
  const ago = (h: number) => Date.now() - h * 3600_000
  const off = [{ id: 'h', name: 'H', color: 0, connected: false }]
  rooms.set('AAAA', room({ code: 'AAAA', players: off, updatedAt: ago(2) }))
  rooms.set('BBBB', room({ code: 'BBBB', players: off, totals: { h: 3 }, updatedAt: ago(2) }))
  rooms.set('CCCC', room({ code: 'CCCC', updatedAt: ago(2) })) // someone is still connected
  rooms.set('DDDD', room({ code: 'DDDD', totals: { h: 3 }, updatedAt: ago(25) }))
  cleanup()
  assert.deepEqual([...rooms.keys()].filter((c) => /^(AAAA|BBBB|CCCC|DDDD)$/.test(c)), ['BBBB', 'CCCC'])
  rooms.delete('BBBB')
  rooms.delete('CCCC')
})

test('limiter and address keys', () => {
  const l = limiter(2, 60_000)
  assert.deepEqual([l.over('a'), l.hit('a'), l.hit('a'), l.over('a'), l.hit('a'), l.hit('b')], [false, false, false, true, true, false])
  assert.equal(ipKey('::ffff:203.0.113.7'), '203.0.113.7')
  assert.equal(ipKey('2001:db8:1:2:aaaa::1'), ipKey('2001:db8:1:2:bbbb:cccc:dddd:eeee'))
  assert.notEqual(ipKey('2001:db8:1:2::1'), ipKey('2001:db8:1:3::1'))
})

// ---------- server ----------

const PORT = 3998
const socks: Socket[] = []
before(() => start(PORT))
after(() => {
  socks.forEach((s) => s.close())
  http.close()
})

let n = 0
/** Each client gets its own address by default, as if it came through the reverse proxy. */
function client(ip = `198.51.100.${++n}`) {
  const s = io(`http://localhost:${PORT}`, { transports: ['websocket'], forceNew: true, extraHeaders: { 'x-forwarded-for': ip } })
  socks.push(s)
  let last: RoomView | null = null
  s.on('room', (v: RoomView) => (last = v))
  const call = (ev: string, p: unknown = {}) => s.emitWithAck(ev, p) as Promise<any>
  const room = async (cond: (v: RoomView) => boolean) => {
    for (let i = 0; i < 100 && !(last && cond(last)); i++) await new Promise((r) => setTimeout(r, 20))
    assert.ok(last && cond(last), 'room state never matched')
    return last!
  }
  return { s, call, room }
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

test('taking over from an absent host: not at once, not by a late-comer', async () => {
  const host = client(), friend = client(), stranger = client()
  const { code } = await host.call('create', { name: 'Hôte' })
  await friend.call('join', { code, name: 'Ami' })
  assert.equal((await friend.call('claimHost')).error, 'L’hôte est toujours là')
  host.s.close()
  await friend.room((v) => v.players[0].connected === false)
  await stranger.call('join', { code, name: 'Intrus' })
  assert.match((await friend.call('claimHost')).error, /quelques secondes/)
  await sleep(350)
  assert.match((await stranger.call('claimHost')).error, /arrivés avant/)
  assert.ok((await friend.call('claimHost')).ok)
  const v = await friend.room((v) => v.hostId === v.me)
  assert.equal(v.players.find((p) => p.name === 'Ami')!.id, v.hostId)
})

test('a socket that moves to another room is marked gone in the first one', async () => {
  const host = client(), friend = client()
  const { code } = await host.call('create', { name: 'Hôte' })
  await friend.call('join', { code, name: 'Ami' })
  await host.call('create', { name: 'Hôte' }) // back to the home screen, new room on the same socket
  const v = await friend.room((v) => v.players.some((p) => !p.connected))
  assert.equal(v.players.find((p) => p.id === v.hostId)!.connected, false)
})

test('a socket already in the room is recognised without token and cannot add more players', async () => {
  const a = client()
  const { code } = await a.call('create', { name: 'Léa' })
  const r = await a.call('join', { code }) // storage blocked: no token to show
  assert.ok(r.ok && !r.needName)
  await a.call('join', { code, name: 'Bot' })
  assert.equal((await a.room(() => true)).players.length, 1)
})

test('wrong room codes are limited per socket and per address', async () => {
  const a = client('192.0.2.1')
  const { code } = await client().call('create', { name: 'Hôte' })
  for (let i = 0; i < 10; i++) assert.equal((await a.call('join', { code: 'ZZZ' + i })).error, 'Salle introuvable')
  assert.match((await a.call('join', { code })).error, /Trop d’essais/) // no oracle left on this socket
  const b = client('192.0.2.1'), c = client('192.0.2.1')
  for (let i = 0; i < 10; i++) await b.call('join', { code: 'ZZZ' + i })
  for (let i = 0; i < 10; i++) await c.call('join', { code: 'ZZZ' + i })
  assert.match((await client('192.0.2.1').call('join', { code })).error, /Trop d’essais/) // 30 misses for the address
  assert.ok((await client('192.0.2.2').call('join', { code })).needName)
})

test('room creation is limited per address', async () => {
  const before = rooms.size
  const a = client('192.0.2.50')
  for (let i = 0; i < 20; i++) assert.ok((await a.call('create', { name: 'x' })).code)
  assert.match((await client('192.0.2.50').call('create', { name: 'x' })).error, /Trop de salles créées/)
  assert.equal(rooms.size, before + 20)
})

test('a player removed while connected cannot come back from the same address', async () => {
  const host = client('192.0.2.60'), troll = client('192.0.2.61'), flatmate = client('192.0.2.60')
  const { code } = await host.call('create', { name: 'Hôte' })
  const t = await troll.call('join', { code, name: 'Troll' })
  await flatmate.call('join', { code, name: 'Coloc' })
  const v = await host.room((v) => v.players.length === 3)
  const id = (name: string) => v.players.find((p) => p.name === name)!.id
  await host.call('kick', { pid: id('Troll') })
  assert.match((await client('192.0.2.61').call('join', { code, name: 'Troll2' })).error, /retiré/)
  assert.ok((await client('192.0.2.61').call('join', { code, token: t.token })).needName === undefined) // old token is dead too
  // same address as the host (same Wi-Fi): removed, but free to come back
  await host.call('kick', { pid: id('Coloc') })
  assert.ok((await client('192.0.2.60').call('join', { code, name: 'Coloc' })).token)
})

test('start keeps only the declared options; an emit without payload is still answered', async () => {
  const a = client(), b = client()
  const { code } = await a.call('create', { name: 'Hôte' })
  await b.call('join', { code, name: 'Ami' })
  assert.equal((await a.call('start', { gameId: '__proto__' })).error, 'Jeu inconnu')
  assert.ok((await a.call('start', { gameId: 'compte', opts: { rounds: 3, junk: 'x'.repeat(50_000), nested: { a: 1 } } })).ok)
  const v = await b.room((v) => !!v.game)
  assert.deepEqual(v.game!.opts, { rounds: 3 })
  assert.ok((await a.s.timeout(1000).emitWithAck('abort')).ok)
})

test('a socket flooding events is cut', async () => {
  const a = client()
  const gone = new Promise((ok) => a.s.on('disconnect', ok))
  for (let i = 0; i < 60; i++) a.s.emit('act', { t: 'spin' })
  assert.equal(await Promise.race([gone, sleep(1500).then(() => 'still connected')]), 'io server disconnect')
})
