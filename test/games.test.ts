import assert from 'node:assert/strict'
import { test } from 'node:test'
import { apply, fill, GameError, normalize, redact } from '../src/shared/engine.ts'
import { loadGame } from '../src/shared/games/index.ts'
import { GAMES } from '../src/shared/games/meta.ts'
import { spinIndex } from '../src/shared/games/roue.ts'
import type { Action, BaseState, Player } from '../src/shared/types.ts'

const P: Player[] = ['Alice', 'Bob', 'Chloé', 'Dan'].map((name, i) => ({ id: name[0].toLowerCase(), name, color: i }))
const ctx = () => ({ used: new Set<string>(), custom: [] as string[], customOnly: false })

async function play(id: string, opts: Record<string, unknown> = {}, players = P) {
  const def = await loadGame(id)
  let s: any = def.setup(players, opts, ctx())
  return {
    def,
    get s() {
      return s
    },
    act(a: Omit<Action, 'step'>, by = 'a') {
      s = apply(def, s, { ...a, step: s.step } as Action, by)
      return s
    },
  }
}

test('Télépathie: grouped answers score +1 per match', async () => {
  const g = await play('telepathie', { rounds: 1 })
  g.act({ t: 'answer', text: 'Pomme' }, 'a')
  assert.throws(() => g.act({ t: 'answer', text: 'x' }, 'a'), GameError)
  g.act({ t: 'answer', text: 'les pommes' }, 'b')
  g.act({ t: 'answer', text: 'Pommes' }, 'c')
  g.act({ t: 'answer', text: 'kiwi' }, 'd')
  assert.equal(g.s.phase, 'reveal')
  g.act({ t: 'next' })
  assert.deepEqual(g.s.scores, { a: 2, b: 2, c: 2, d: 0 })
  assert.equal(g.s.done, true)
})

test('Le Bon Compte: exact answer +3', async () => {
  const g = await play('compte', { rounds: 1 })
  const a = g.s.hidden.deck[0].a
  g.act({ t: 'guess', v: a }, 'a')
  g.act({ t: 'guess', v: a + 10 }, 'b')
  g.act({ t: 'guess', v: a + 100 }, 'c')
  g.act({ t: 'guess', v: a - 100 }, 'd')
  assert.deepEqual(g.s.scores, { a: 3, b: 0, c: 0, d: 0 })
})

test('Le Miroir: predictions of received votes', async () => {
  const g = await play('miroir', { rounds: 1 })
  for (const [by, guess] of [['a', 4], ['b', 0], ['c', 1], ['d', 3]] as const) g.act({ t: 'vote', vote: 'a', guess }, by)
  assert.deepEqual(g.s.scores, { a: 2, b: 2, c: 1, d: 0 })
})

test('La Jauge: target guesses the average', async () => {
  const g = await play('jauge', { rounds: 1 })
  const t = g.s.target
  const rest = P.map((p) => p.id).filter((id) => id !== t)
  assert.throws(() => g.act({ t: 'rate', v: 10 }, t), GameError)
  rest.forEach((id, i) => g.act({ t: 'rate', v: [40, 50, 60][i] }, id))
  assert.equal(g.s.hidden.avg, 50)
  assert.throws(() => g.act({ t: 'guess', v: 50 }, rest[0]), GameError)
  g.act({ t: 'guess', v: 53 }, t)
  assert.equal(g.s.scores[t], 3)
  assert.ok(!g.s.prompt.includes('{joueur}'))
})

test('Qui Me Connaît: target validates guesses', async () => {
  const g = await play('copain', { rounds: 1 })
  const t = g.s.target
  for (const p of P) g.act({ t: 'write', text: `réponse ${p.id}` }, p.id)
  const other = g.s.answers[0].pid
  g.act({ t: 'judge', correct: [other, t] }, t) // the target's own id is ignored
  assert.equal(g.s.scores[other], 1)
  assert.equal(g.s.scores[t], 1)
})

test('Le Procès: majority, defense, acquittal', async () => {
  const g = await play('proces', { rounds: 1 })
  assert.throws(() => g.act({ t: 'vote', vote: 'a' }, 'a'), GameError) // no self vote
  g.act({ t: 'vote', vote: 'b' }, 'a')
  for (const id of ['b', 'c', 'd']) g.act({ t: 'vote', vote: 'a' }, id)
  assert.equal(g.s.accused, 'a')
  assert.equal(g.s.phase, 'defense')
  g.act({ t: 'next' })
  assert.throws(() => g.act({ t: 'verdict', guilty: false }, 'a'), GameError)
  g.act({ t: 'verdict', guilty: false }, 'b')
  g.act({ t: 'verdict', guilty: false }, 'c')
  g.act({ t: 'verdict', guilty: true }, 'd')
  assert.equal(g.s.acquitted, true)
  assert.deepEqual(g.s.scores, { a: 3, b: 1, c: 1, d: 1 })
})

test('Classement Secret: judge question stays private', async () => {
  const g = await play('classement', { rounds: 1 })
  const j = g.s.judge
  const rest = P.map((p) => p.id).filter((id) => id !== j)
  assert.ok(g.s.private[j].question)
  const seen = redact(g.s, rest[0]) as any
  assert.equal(seen.private, undefined)
  assert.equal(seen.hidden, undefined)
  assert.throws(() => g.act({ t: 'rank', ranking: rest.slice(1) }, j), GameError)
  g.act({ t: 'rank', ranking: rest }, j)
  const answer = g.s.hidden.rounds[0].answer
  g.act({ t: 'guess', pick: answer }, rest[0])
  g.act({ t: 'guess', pick: (answer + 1) % 4 }, rest[1])
  g.act({ t: 'guess', pick: (answer + 2) % 4 }, rest[2])
  assert.equal(g.s.scores[rest[0]], 1)
  assert.equal(g.s.scores[j], 1)
})

test('Quitte ou Double: double then bank, wrong answer loses the pot', async () => {
  const two = await play('quitte', { rounds: 1, cats: ['culture', 'sport'] })
  assert.equal(two.s.phase, 'cat')
  assert.throws(() => two.act({ t: 'cat', cat: two.s.cats[0] }, P.find((p) => p.id !== two.s.player)!.id), GameError)

  const g = await play('quitte', { rounds: 1, cats: ['culture'] })
  const p1 = g.s.player
  assert.equal(g.s.phase, 'question', 'a single category skips the choice')
  g.act({ t: 'answer', pick: g.s.hidden.answer }, p1)
  assert.equal(g.s.pot, 1)
  g.act({ t: 'continue' }, p1)
  assert.equal(g.s.phase, 'question')
  g.act({ t: 'answer', pick: g.s.hidden.answer }, p1)
  g.act({ t: 'bank' }, p1)
  assert.equal(g.s.scores[p1], 2)
  g.act({ t: 'next' })
  const p2 = g.s.player
  g.act({ t: 'answer', pick: (g.s.hidden.answer + 1) % 4 }, p2)
  assert.equal(g.s.outcome, 'lost')
  assert.equal(g.s.scores[p2], 0)
})

test('Pitch Raté (maison): finder and narrator score', async () => {
  const g = await play('pitch', { rounds: 1, mode: 'maison' })
  const lead = g.s.lead
  const other = P.find((p) => p.id !== lead)!.id
  assert.ok(g.s.constraint)
  assert.equal((redact(g.s, other) as any).private, undefined)
  g.act({ t: 'found', winner: other }, lead)
  assert.equal(g.s.scores[other], 1)
  assert.equal(g.s.scores[lead], 1)
})

test('Pile Poil: plus ou moins', async () => {
  const g = await play('pilepoil', { rounds: 1, mode: 'plusmoins' })
  const m = g.s.master
  g.act({ t: 'pick', n: 7 }, m)
  for (const v of [3, 10, 7]) {
    const hint = (g.act({ t: 'guess', v }, g.s.guesser), g.s.guesses.at(-1).hint)
    assert.equal(hint, v === 3 ? 'plus' : v === 10 ? 'moins' : 'pile')
  }
  assert.equal(g.s.scores[m], 2)
  assert.equal(g.s.scores[g.s.winner], 3)
})

test('Pile Poil: l’Échelle perfect order', async () => {
  const g = await play('pilepoil', { rounds: 1, mode: 'echelle' })
  for (const p of P) g.act({ t: 'ack' }, p.id)
  const nums = g.s.hidden.numbers
  g.act({ t: 'order', ids: P.map((p) => p.id).sort((x, y) => nums[x] - nums[y]) })
  assert.equal(g.s.perfect, true)
  assert.deepEqual(Object.values(g.s.scores), [2, 2, 2, 2])
})

test('La Bombe: passes, secret fuse, boom', async () => {
  const g = await play('bombe', { rounds: 2, meche: 'courte' })
  const first = g.s.holder
  assert.throws(() => g.act({ t: 'light' }, g.s.order[1]), GameError)
  g.act({ t: 'light' }, first)
  assert.equal(g.def.alarm!(g.s), g.s.hidden.at)
  assert.equal((redact(g.s, first) as any).hidden, undefined, 'the deadline stays secret')
  assert.throws(() => g.act({ t: 'timeout' }, first), /Pas encore/)
  g.act({ t: 'pass' }, first)
  const second = g.s.holder
  assert.equal(second, g.s.order[1])
  assert.throws(() => g.act({ t: 'pass' }, first), GameError)
  g.s.hidden.at = Date.now() - 1
  g.act({ t: 'timeout' }, '')
  assert.equal(g.s.loser, second)
  assert.equal(g.s.scores[second], 0)
  assert.ok(P.filter((p) => p.id !== second).every((p) => g.s.scores[p.id] === 1))
  assert.equal(g.def.alarm!(g.s), null)
  g.act({ t: 'next' })
  assert.equal(g.s.holder, second, 'the loser starts the next round')
  assert.equal(g.s.phase, 'ready')
})

test('Le Marathon relays the delayed trigger of its rounds', async () => {
  const def = await loadGame('marathon')
  const s: any = def.setup(P, { rounds: 2 }, ctx())
  s.phase = 'play'
  s.subId = 'bombe'
  s.sub = (await loadGame('bombe')).setup(P, { rounds: 1 }, ctx())
  assert.equal(def.alarm!(s), null)
  s.sub.phase = 'live'
  s.sub.hidden.at = 123
  assert.equal(def.alarm!(s), 123)
})

test('Le Petit Bac: unique 2, shared 1, wrong letter and refused 0', async () => {
  const g = await play('petitbac', { rounds: 1, ncats: 5 })
  const L = g.s.letter
  const w = (x: string) => L + x
  assert.throws(() => g.act({ t: 'submit', answers: [w('a'), '', '', '', ''], stop: true }, 'a'), /Remplis/)
  g.act({ t: 'submit', answers: [w('alpha'), w('beta'), 'Zzz', w('x'), w('y')], stop: true }, 'a')
  assert.equal(g.s.stopped, 'a')
  g.act({ t: 'submit', answers: [w('ALPHA'), w('gamma'), '', '', ''] }, 'b')
  g.act({ t: 'submit', answers: ['', '', '', '', ''] }, 'c')
  g.act({ t: 'submit', answers: ['', '', '', '', w('y')] }, 'd')
  assert.equal(g.s.phase, 'review')
  g.act({ t: 'reject', pid: 'a', i: 3 }, 'b')
  g.act({ t: 'next' })
  // a: shared 1 + unique 2 + wrong letter 0 (unless L is Z) + refused 0 + shared 1
  assert.equal(g.s.scores.a, L === 'Z' ? 6 : 4)
  assert.equal(g.s.scores.b, 3)
  assert.equal(g.s.scores.c, 0)
  assert.equal(g.s.scores.d, 1)
})

test('La Roue: weighted spin and validation', async () => {
  assert.equal(spinIndex([{ label: 'a', weight: 1 }, { label: 'b', weight: 3 }], 0), 0)
  assert.equal(spinIndex([{ label: 'a', weight: 1 }, { label: 'b', weight: 3 }], 0.3), 1)
  const g = await play('roue')
  assert.throws(() => g.act({ t: 'set', segments: [{ label: 'seule' }] }), GameError)
  g.act({ t: 'set', title: 'Test', segments: [{ label: 'x', weight: 2 }, { label: 'y', weight: 99 }] })
  assert.equal(g.s.segments[1].weight, 1)
  g.act({ t: 'spin' })
  assert.ok(g.s.result === 0 || g.s.result === 1)
  g.act({ t: 'finish' })
  assert.equal(g.s.done, true)
})

test('stale "next" taps are rejected', async () => {
  const g = await play('telepathie', { rounds: 2 })
  g.act({ t: 'force' })
  const def = g.def
  assert.throws(() => apply(def, g.s, { t: 'next', step: 0 }, 'a'), /Déjà fait/)
})

/** Bot: only "force" (host skips waiting) and "next" must always reach the end. */
async function autoplay(id: string, opts: Record<string, unknown>, players = P) {
  const g = await play(id, opts, players)
  for (let i = 0; i < 500 && !g.s.done; i++) {
    const pend = g.def.pending(g.s)
    if (pend.players.length) g.act({ t: 'force' })
    else
      try {
        g.act({ t: 'next' })
      } catch {
        g.act({ t: 'force' }) // phases where the host acts (e.g. ordering in l’Échelle)
      }
    const view = redact(g.s, 'a') as BaseState
    assert.equal((view as any).hidden, undefined)
  }
  assert.equal(g.s.done, true, `${id} never ended`)
  return g.s
}

for (const meta of GAMES.filter((m) => !['roue', 'loup'].includes(m.id))) // loup: covered by test/loup.test.ts
  test(`${meta.name} always reaches the end (force/next only)`, async () => {
    const s = await autoplay(meta.id, { rounds: 3 }, P.slice(0, Math.max(meta.min, 3)))
    assert.ok(Object.values(s.scores).every((n) => Number.isFinite(n)))
  })

test('Le Marathon: no game twice in a row', async () => {
  const g = await play('marathon', { rounds: 20 })
  assert.equal(g.s.queue.length, 20)
  g.s.queue.forEach((id: string, i: number) => assert.notEqual(id, g.s.queue[i - 1]))
  assert.equal(new Set(g.s.used).size, g.s.used.length, 'no content drawn twice in one marathon')
})

test('custom pack lines are used', async () => {
  const def = await loadGame('telepathie')
  const s: any = def.setup(P, { rounds: 2 }, { used: new Set(), custom: ['Mon thème A', 'Mon thème B'], customOnly: true })
  assert.deepEqual([...s.hidden.deck].sort(), ['Mon thème A', 'Mon thème B'])
})

test('text helpers', () => {
  assert.equal(fill('Le plat préféré de {joueur} ?', 'Alice'), 'Le plat préféré d’Alice ?')
  assert.equal(fill('Le plat préféré de {joueur} ?', 'Bob'), 'Le plat préféré de Bob ?')
  assert.equal(normalize('Les Bananes'), 'banane')
  assert.equal(normalize(' Éléphant '), normalize('elephants'))
})
