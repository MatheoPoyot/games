import { base, check, draw, fail, hid, isPlayer, roundsOf } from '../engine.ts'
import type { BaseState, GameDef, PlayerId } from '../types.ts'
import facts, { type Fact } from '../content/compte.ts'

export type S = BaseState & {
  phase: 'guess' | 'reveal'
  q: { q: string; u?: string; a?: number; f?: string }
  submitted: PlayerId[]
  results: { pid: PlayerId; v: number; diff: number }[]
  gained: Record<PlayerId, number>
  hidden: { deck: Fact[]; guesses: Record<PlayerId, number> }
}

const ask = (f: Fact) => ({ q: f.q, u: f.u })

function reveal(s: S) {
  const f = s.hidden.deck[s.round]
  s.q = { ...ask(f), a: f.a, f: f.f }
  s.results = Object.entries(s.hidden.guesses)
    .map(([pid, v]) => ({ pid, v, diff: Math.abs(v - f.a) }))
    .sort((a, b) => a.diff - b.diff)
  const best = s.results[0]?.diff
  s.gained = Object.fromEntries(s.results.filter((r) => r.diff === best).map((r) => [r.pid, r.diff === 0 ? 3 : 2]))
  for (const [pid, n] of Object.entries(s.gained)) s.scores[pid] += n
  s.phase = 'reveal'
}

const def: GameDef<S> = {
  setup(players, opts, ctx) {
    const s = base(players, roundsOf(opts), 'guess') as S
    const deck = draw(facts, s.rounds, ctx.used, (f) => hid(f.q))
    s.used = deck.map((f) => hid(f.q))
    s.hidden = { deck, guesses: {} }
    Object.assign(s, { q: ask(deck[0]), submitted: [], results: [], gained: {} })
    return s
  },
  act(s, a, by) {
    switch (a.t) {
      case 'guess': {
        check(s.phase === 'guess' && isPlayer(s, by) && !s.submitted.includes(by))
        const v = Number(a.v)
        check(Number.isFinite(v) && Math.abs(v) < 1e12, 'Nombre invalide')
        s.hidden.guesses[by] = v
        s.submitted.push(by)
        if (s.submitted.length === s.players.length) reveal(s)
        return s
      }
      case 'force':
        check(s.phase === 'guess')
        reveal(s)
        return s
      case 'next':
        check(s.phase === 'reveal')
        s.round++
        s.hidden.guesses = {}
        if (s.round >= s.rounds) s.done = true
        else Object.assign(s, { phase: 'guess', q: ask(s.hidden.deck[s.round]), submitted: [], results: [], gained: {} })
        return s
    }
    return fail('Action inconnue')
  },
  pending: (s) =>
    s.phase === 'guess'
      ? { players: s.players.map((p) => p.id).filter((id) => !s.submitted.includes(id)), secret: true }
      : { players: [], secret: false },
}
export default def
