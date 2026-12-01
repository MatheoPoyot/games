import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { io, type Socket } from 'socket.io-client'
import { http, start } from '../src/server/index.ts'
import type { RoomView } from '../src/shared/types.ts'

const PORT = 3997 // 3998: security.test.ts, 3999: online.test.ts
const url = `http://localhost:${PORT}`
const socks: Socket[] = []

before(() => start(PORT))
after(() => {
  socks.forEach((s) => s.close())
  http.close()
})

function client(name: string) {
  const s = io(url, { transports: ['websocket'] })
  socks.push(s)
  let last: RoomView | null = null
  s.on('room', (v: RoomView) => (last = v))
  const call = (ev: string, p: unknown = {}) => s.emitWithAck(ev, p) as Promise<any>
  const room = async (cond: (v: RoomView) => boolean = () => true) => {
    for (let i = 0; i < 150 && !(last && cond(last)); i++) await new Promise((r) => setTimeout(r, 20))
    assert.ok(last && cond(last), `${name}: room state never matched`)
    return last!
  }
  const st = () => last!.game!.state as any
  const act = async (a: Record<string, unknown>) => {
    const r = await call('act', { ...a, step: st().step })
    assert.ok(r.ok, `${name} ${a.t}: ${r.error}`)
  }
  return { name, s, call, room, st, act, me: () => last!.me }
}

async function table(n: number) {
  const names = ['Alice', 'Bob', 'Chloé', 'Dan', 'Emma', 'Farid', 'Gus'].slice(0, n)
  const cs = names.map(client)
  const { code } = await cs[0].call('create', { name: names[0], color: 0 })
  for (const c of cs.slice(1)) assert.ok((await c.call('join', { code, name: c.name })).ok)
  for (const c of cs) await c.room((v) => v.players.length === n)
  return cs
}

/** What each phone receives must never reveal another living player's role. */
function noLeak(c: ReturnType<typeof client>) {
  const s = c.st()
  assert.equal(s.hidden, undefined, `${c.name}: hidden leaked`)
  const keys = Object.keys(s.private ?? {})
  assert.ok(keys.length <= 1 && (!keys.length || keys[0] === c.me()), `${c.name}: sees ${keys}`)
  const mine = s.private?.[c.me()]
  if (mine && s.alive.includes(c.me()) && s.phase !== 'end') assert.equal(mine.all, undefined, `${c.name}: alive but sees everything`)
}

test('6 phones, app narrator: a full game without leaks', async () => {
  const cs = await table(6)
  const [host] = cs
  assert.ok((await host.call('start', { gameId: 'loup', opts: { narrateur: 'app', debat: 0, capitaine: false } })).ok)
  for (const c of cs) await c.room((v) => v.game?.id === 'loup')
  const ids = cs.map((c) => c.me())
  await host.act({ t: 'next', counts: { loup: 1, voyante: 1, sorciere: 1, chasseur: 1, villageois: 2 }, circle: ids })
  for (const c of cs) await c.room((v) => (v.game?.state as any).phase === 'deal')

  const role: Record<string, string> = {}
  for (const c of cs) {
    noLeak(c)
    role[c.name] = c.st().private[c.me()].role
  }
  assert.deepEqual(Object.values(role).sort(), ['chasseur', 'loup', 'sorciere', 'villageois', 'villageois', 'voyante'])
  const by = (r: string) => cs.find((c) => role[c.name] === r)!
  const wolf = by('loup'), seer = by('voyante'), witch = by('sorciere')
  const villager = cs.find((c) => role[c.name] === 'villageois')!

  for (const c of cs) await c.act({ t: 'seen' })
  await host.room((v) => (v.game?.state as any).phase === 'night')
  // the waiting list shows everyone alive: nobody can tell who is acting
  const pend = (await host.room()).game!.pending.players
  assert.equal(pend.length, 6)
  for (const c of cs) noLeak(c)

  await seer.room((v) => (v.game?.state as any).private?.[seer.me()]?.act === 'voyante')
  assert.equal((await villager.call('act', { t: 'see', target: wolf.me(), step: villager.st().step })).ok, undefined, 'only the seer may look')
  await seer.act({ t: 'see', target: wolf.me() })
  await seer.room((v) => (v.game?.state as any).private?.[seer.me()]?.notes?.some((n: any) => n.role === 'loup'))

  await wolf.room((v) => (v.game?.state as any).private?.[wolf.me()]?.act === 'loups')
  await wolf.act({ t: 'wolf', target: villager.me() })
  await witch.room((v) => (v.game?.state as any).private?.[witch.me()]?.victim === villager.me())
  assert.equal(seer.st().private[seer.me()].victim, undefined, 'only the witch learns the victim')
  await witch.act({ t: 'witch', save: false, kill: null })

  await host.room((v) => (v.game?.state as any).phase === 'dawn')
  assert.ok(!host.st().alive.includes(villager.me()))
  await villager.room((v) => !!(v.game?.state as any).private?.[villager.me()]?.all)
  assert.ok(villager.st().private[villager.me()].all.role, 'the dead see every role')
  for (const c of cs) if (c !== villager) noLeak(c)

  await host.act({ t: 'next' }) // → debate (no timer)
  await host.room((v) => (v.game?.state as any).phase === 'debate')
  await host.act({ t: 'next' }) // → vote
  for (const c of cs) await c.room((v) => (v.game?.state as any).phase === 'vote')
  const alive = cs.filter((c) => c !== villager)
  for (const c of alive) await c.act({ t: 'vote', target: c === wolf ? seer.me() : wolf.me() })

  await host.room((v) => (v.game?.state as any).phase === 'verdict')
  assert.equal(host.st().ballots[seer.me()], wolf.me(), 'ballots are revealed after the count')
  await host.act({ t: 'next' })
  await host.room((v) => (v.game?.state as any).phase === 'end')
  assert.equal(host.st().winner, 'village')
  assert.equal(host.st().reveal[wolf.me()], 'loup', 'every card is revealed at the end')
  await host.act({ t: 'next' })
  const end = await host.room((v) => !!v.game?.state.done)
  assert.equal(end.totals[wolf.me()], 0)
  assert.equal(end.totals[seer.me()], 1)
})

test('5 phones, the host narrates and does not play', async () => {
  const cs = await table(5)
  const [mj, ...players] = cs
  assert.ok((await mj.call('start', { gameId: 'loup', opts: { narrateur: 'mj', debat: 60, capitaine: true } })).ok)
  for (const c of cs) await c.room((v) => v.game?.id === 'loup')
  const ids = players.map((c) => c.me())
  await mj.act({ t: 'next', counts: { loup: 1, voyante: 1, villageois: 2 }, circle: ids })
  await mj.room((v) => (v.game?.state as any).phase === 'deal')
  assert.equal(mj.st().mj, mj.me())
  assert.equal(mj.st().private[mj.me()].role, undefined, 'the narrator has no card')
  assert.ok(mj.st().private[mj.me()].all, 'the narrator sees everything')
  for (const c of players) noLeak(c)
  const roles = mj.st().private[mj.me()].all.role as Record<string, string>
  const wolf = ids.find((id) => roles[id] === 'loup')!
  const seer = ids.find((id) => roles[id] === 'voyante')!

  for (const c of players) await c.act({ t: 'seen' })
  await mj.room((v) => (v.game?.state as any).phase === 'night')
  assert.deepEqual((await mj.room()).game!.pending.players, [mj.me()], 'only the narrator acts')
  assert.equal((await players[0].call('act', { t: 'see', target: wolf, step: players[0].st().step })).error, 'Réservé au meneur')
  await mj.act({ t: 'see', target: wolf })
  const prey = ids.find((id) => id !== wolf && id !== seer)!
  await mj.room((v) => (v.game?.state as any).at === 'loups')
  await mj.act({ t: 'wolf', target: prey })
  await mj.room((v) => (v.game?.state as any).phase === 'dawn')
  await mj.act({ t: 'next' }) // → captain election
  await mj.room((v) => (v.game?.state as any).phase === 'captain')
  await mj.act({ t: 'cvote', target: seer })
  await mj.room((v) => (v.game?.state as any).phase === 'debate')
  assert.ok(mj.st().until > Date.now(), 'the debate timer runs')
  await mj.act({ t: 'next' }) // the host cuts the debate short
  await mj.room((v) => (v.game?.state as any).phase === 'vote')
  await mj.act({ t: 'eliminate', target: wolf })
  await mj.act({ t: 'next' })
  await mj.room((v) => (v.game?.state as any).phase === 'end')
  assert.equal(mj.st().winner, 'village')
})
