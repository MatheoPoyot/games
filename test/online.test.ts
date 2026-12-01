import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { io, type Socket } from 'socket.io-client'
import { http, start } from '../src/server/index.ts'
import type { RoomView } from '../src/shared/types.ts'

const PORT = 3999
const url = `http://localhost:${PORT}`
const socks: Socket[] = []

before(() => start(PORT))
after(() => {
  socks.forEach((s) => s.close())
  http.close()
})

function client() {
  const s = io(url, { transports: ['websocket'] })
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

test('3 phones play a round of Télépathie, one reconnects with its token', async () => {
  const a = client(), b = client(), c = client()
  const { code, token: ta } = await a.call('create', { name: 'Alice', color: 1 })
  assert.match(code, /^[A-Z]{4}$/)
  assert.ok((await b.call('join', { code, name: 'Bob' })).ok)
  const joinedC = await c.call('join', { code, name: 'Chloé' })
  await a.room((v) => v.players.length >= 3)

  assert.equal((await b.call('start', { gameId: 'telepathie', opts: { rounds: 1 } })).error, 'Réservé à l’hôte')
  assert.ok((await a.call('start', { gameId: 'telepathie', opts: { rounds: 1 } })).ok)
  const v0 = await b.room((v) => v.game?.id === 'telepathie')
  assert.equal((v0.game!.state as any).hidden, undefined, 'hidden state must not leak')

  await a.call('act', { t: 'answer', text: 'Banane' })
  await b.call('act', { t: 'answer', text: 'les bananes' })
  // c reconnects on a fresh socket with its token before answering
  c.s.close()
  const c2 = client()
  assert.ok((await c2.call('join', { code, token: joinedC.token })).ok)
  await c2.call('act', { t: 'answer', text: 'citron' })

  const rev = await a.room((v) => (v.game?.state as any)?.phase === 'reveal')
  const groups = (rev.game!.state as any).groups
  assert.equal(groups[0].members.length, 2)
  await a.call('act', { t: 'next', step: rev.game!.state.step })
  const end = await a.room((v) => !!v.game?.state.done)
  const alice = end.players.find((p) => p.name === 'Alice')!.id
  assert.equal(end.totals[alice], 1)
  assert.ok(ta)
})
