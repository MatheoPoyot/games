import assert from 'node:assert/strict'
import { test } from 'node:test'
import { apply, GameError, redact } from '../src/shared/engine.ts'
import { ROLE, ROLES, suggest, type RoleId } from '../src/shared/content/loup.ts'
import def, { type S } from '../src/shared/games/loup.ts'
import type { Action, Player } from '../src/shared/types.ts'

const ctx = () => ({ used: new Set<string>(), custom: [] as string[], customOnly: false })

/** A game with fixed roles: player i (id 'a', 'b', …) gets roles[i]. */
function game(roles: RoleId[], opts: Record<string, unknown> = {}) {
  const players: Player[] = roles.map((_, i) => ({ id: String.fromCharCode(97 + i), name: `P${String.fromCharCode(65 + i)}`, color: i }))
  let s = def.setup(players, { capitaine: false, ...opts }, ctx())
  const act = (a: Omit<Action, 'step'>, by = 'a') => (s = apply(def, s, { ...a, step: s.step } as Action, by))
  const counts: Record<string, number> = {}
  for (const r of roles) counts[r] = (counts[r] ?? 0) + 1
  act({ t: 'next', counts, circle: players.map((p) => p.id) })
  roles.forEach((r, i) => (s.hidden.role[players[i].id] = r))
  s.hidden.wolves = players.filter((_, i) => roles[i] === 'loup').map((p) => p.id)
  for (const p of players) act({ t: 'seen' }, p.id)
  return {
    get s(): S {
      return s
    },
    act,
  }
}

test('suggested compositions are valid from 4 to 30 players', () => {
  for (let n = 4; n <= 30; n++) {
    const c = suggest(n)
    const total = Object.values(c).reduce((a, b) => a + b, 0)
    assert.equal(total, n, `n=${n}`)
    assert.ok((c.loup ?? 0) >= 1 && c.loup! < n)
    for (const [id, k] of Object.entries(c)) {
      const r = ROLE[id as RoleId]
      assert.ok(k <= r.max && (!r.group || k === r.group), `${id}×${k} for ${n}`)
    }
  }
  assert.equal(ROLES.length, 22)
})

test('composition is validated', () => {
  const players: Player[] = 'abcde'.split('').map((id, i) => ({ id, name: id, color: i }))
  const s = def.setup(players, {}, ctx())
  const circle = players.map((p) => p.id)
  const bad = (counts: object, c = circle) => assert.throws(() => apply(def, s, { t: 'next', step: s.step, counts, circle: c }, 'a'), GameError)
  bad({ loup: 1, villageois: 3 }) // 4 cards for 5
  bad({ villageois: 5 }) // no wolf
  bad({ loup: 1, soeur: 1, villageois: 3 }) // sisters come in pairs
  bad({ loup: 1, villageois: 4 }, ['a', 'b']) // seating incomplete
})

test('a full night and the hunter ends the game', () => {
  const g = game(['loup', 'voyante', 'sorciere', 'chasseur', 'villageois', 'villageois'])
  assert.equal(g.s.phase, 'night')
  assert.equal(g.s.at, 'voyante')
  // the waiting list shows everyone alive, never who is acting
  assert.deepEqual(def.pending(g.s).players, g.s.alive)
  assert.throws(() => g.act({ t: 'see', target: 'a' }, 'e'), GameError)
  g.act({ t: 'see', target: 'a' }, 'b')
  assert.equal(g.s.hidden.notes.b[0].role, 'loup')
  g.act({ t: 'wolf', target: 'd' }, 'a')
  assert.equal(g.s.at, 'sorciere')
  assert.equal(g.s.private.c.victim, 'd', 'the witch sees the victim at her step')
  assert.equal(g.s.private.e.victim, undefined)
  g.act({ t: 'witch', save: false, kill: null }, 'c')
  assert.equal(g.s.phase, 'dawn')
  assert.ok(!g.s.alive.includes('d'))
  g.act({ t: 'next' })
  assert.equal(g.s.phase, 'wait')
  assert.deepEqual(def.pending(g.s).players, ['d'])
  g.act({ t: 'shoot', target: 'a' }, 'd')
  assert.equal(g.s.phase, 'end')
  assert.equal(g.s.winner, 'village')
  assert.deepEqual(g.s.scores, { a: 0, b: 1, c: 1, d: 1, e: 1, f: 1 })
  g.act({ t: 'next' })
  assert.equal(g.s.done, true)
})

test('roles never leak to living players', () => {
  const g = game(['loup', 'loup', 'voyante', 'villageois', 'villageois', 'villageois'])
  const view = redact(g.s, 'c') as S
  assert.equal((view as any).hidden, undefined)
  assert.deepEqual(Object.keys(view.private), ['c'])
  assert.equal(view.private.c.all, undefined)
  assert.equal(view.private.c.wolves, undefined)
  assert.deepEqual((redact(g.s, 'a') as S).private.a.wolves, ['a', 'b'], 'wolves know the pack')
})

test('wolves must agree; the witch can save herself', () => {
  const g = game(['loup', 'loup', 'sorciere', 'villageois', 'villageois', 'villageois'])
  g.act({ t: 'wolf', target: 'c' }, 'a')
  g.act({ t: 'wolf', target: 'd' }, 'b')
  assert.equal(g.s.at, 'loups')
  assert.deepEqual(g.s.private.a.wolfVotes, { a: 'c', b: 'd' })
  g.act({ t: 'wolf', target: 'c' }, 'b')
  assert.equal(g.s.at, 'sorciere')
  assert.equal(g.s.private.c.victim, 'c')
  g.act({ t: 'witch', save: true, kill: null }, 'c')
  assert.deepEqual(g.s.news, ['🌅 Personne n’est mort cette nuit.'])
  assert.equal(g.s.hidden.potions.life, false)
})

test('lovers die together and the hunter still shoots', () => {
  const g = game(['loup', 'cupidon', 'chasseur', 'villageois', 'villageois', 'villageois'])
  g.act({ t: 'cupid', a: 'c', b: 'd' }, 'b')
  g.act({ t: 'wolf', target: 'd' }, 'a')
  assert.ok(!g.s.alive.includes('c') && !g.s.alive.includes('d'))
  g.act({ t: 'next' })
  assert.equal(g.s.wait[0].who, 'c')
})

test('Ancien survives one attack; killed by the village, powers are lost', () => {
  const g = game(['loup', 'ancien', 'voyante', 'villageois', 'villageois', 'villageois'])
  g.act({ t: 'see', target: 'd' }, 'c')
  g.act({ t: 'wolf', target: 'b' }, 'a')
  assert.ok(g.s.alive.includes('b'))
  g.act({ t: 'next' }) // → debate
  g.act({ t: 'next' }) // → vote
  for (const id of ['a', 'c', 'd', 'e', 'f']) g.act({ t: 'vote', target: 'b' }, id)
  g.act({ t: 'vote', target: 'a' }, 'b')
  assert.equal(g.s.hidden.lost, true)
  g.act({ t: 'next' }) // night 2: the seer has lost her power
  assert.equal(g.s.at, 'loups')
})

test('Chevalier: the wolf to his left dies the next morning', () => {
  const g = game(['chevalier', 'villageois', 'loup', 'villageois', 'loup', 'villageois'])
  g.act({ t: 'wolf', target: 'a' }, 'c')
  g.act({ t: 'wolf', target: 'a' }, 'e')
  assert.equal(g.s.hidden.tetanus, 'c')
  g.act({ t: 'next' })
  g.act({ t: 'next' })
  for (const id of ['b', 'c', 'd', 'e', 'f']) g.act({ t: 'vote', target: id === 'f' ? 'b' : 'f' }, id)
  g.act({ t: 'next' }) // night 2
  g.act({ t: 'wolf', target: 'd' }, 'c')
  g.act({ t: 'wolf', target: 'd' }, 'e')
  assert.ok(!g.s.alive.includes('c'), 'tetanus')
})

test('idiot is spared once, scapegoat dies on a tie', () => {
  const g = game(['loup', 'idiot', 'bouc', 'villageois', 'villageois', 'villageois'])
  g.act({ t: 'wolf', target: 'f' }, 'a')
  g.act({ t: 'next' })
  g.act({ t: 'next' })
  for (const id of ['a', 'c', 'd', 'e']) g.act({ t: 'vote', target: 'b' }, id)
  g.act({ t: 'vote', target: 'a' }, 'b')
  assert.equal(g.s.idiot, 'b')
  assert.ok(g.s.alive.includes('b'))
  g.act({ t: 'next' }) // night 2
  g.act({ t: 'wolf', target: 'e' }, 'a')
  g.act({ t: 'next' })
  g.act({ t: 'next' })
  assert.throws(() => g.act({ t: 'vote', target: 'a' }, 'b'), GameError, 'the idiot no longer votes')
  g.act({ t: 'vote', target: 'd' }, 'a')
  g.act({ t: 'vote', target: 'a' }, 'c')
  g.act({ t: 'vote', target: 'c' }, 'd') // a:1 c:1 d:1 → tie
  assert.ok(!g.s.alive.includes('c'), 'the scapegoat pays')
  g.act({ t: 'next' })
  g.act({ t: 'bouc', voters: ['d'] }, 'c')
  assert.deepEqual(g.s.voters, ['d'])
})

test('a wolf and a villager in love win alone', () => {
  const g = game(['loup', 'cupidon', 'villageois', 'villageois'])
  g.act({ t: 'cupid', a: 'a', b: 'c' }, 'b')
  g.act({ t: 'wolf', target: 'b' }, 'a')
  g.act({ t: 'next' })
  g.act({ t: 'next' })
  g.act({ t: 'vote', target: 'd' }, 'a')
  g.act({ t: 'vote', target: 'd' }, 'c')
  g.act({ t: 'vote', target: 'a' }, 'd')
  g.act({ t: 'next' })
  assert.equal(g.s.winner, 'amoureux')
  assert.deepEqual(g.s.scores, { a: 1, b: 0, c: 1, d: 0 })
})

test('single phone: the narrator enters every choice', () => {
  const g = game(['loup', 'voyante', 'villageois', 'villageois', 'villageois'], { local: true })
  assert.equal(g.s.mj, 'phone')
  assert.deepEqual(def.pending(g.s).players, [])
  g.act({ t: 'see', target: 'a' }, 'c') // any `by`: the phone is the narrator
  g.act({ t: 'wolf', target: 'c' }, 'c')
  assert.ok(!g.s.alive.includes('c'))
  g.act({ t: 'next' })
  g.act({ t: 'next' })
  g.act({ t: 'eliminate', target: 'a' }, 'b')
  g.act({ t: 'next' })
  assert.equal(g.s.winner, 'village')
  assert.ok(g.s.private.phone.all, 'the narrator sees everything')
})

test('online narrator: the host does not play', () => {
  const players: Player[] = 'abcde'.split('').map((id, i) => ({ id, name: id, color: i }))
  const s = def.setup(players, { narrateur: 'mj' }, ctx())
  const next = apply(def, s, { t: 'next', step: s.step, counts: { loup: 1, villageois: 3 }, circle: ['b', 'c', 'd', 'e'] } as Action, 'a')
  assert.equal(next.mj, 'a')
  assert.equal(next.hidden.role.a, undefined)
  assert.deepEqual(def.pending(next).players.sort(), ['b', 'c', 'd', 'e'])
})
