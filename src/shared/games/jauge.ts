import { base, check, deck, fail, fill, int, isPlayer, nameOf, others, prompts, roundsOf, shuffle, turnOf } from '../engine.ts'
import type { BaseState, GameDef, PlayerId } from '../types.ts'
import content from '../content/jauge.ts'

export type S = BaseState & {
  phase: 'rate' | 'guess' | 'reveal'
  order: PlayerId[]
  target: PlayerId
  prompt: string
  submitted: PlayerId[]
  /** at reveal */
  values: number[]
  avg: number
  guess: number | null
  gain: number
  /** `avg` stays hidden until the reveal: it is what the target must guess */
  hidden: { deck: string[]; values: Record<PlayerId, number>; avg: number }
}

export const points = (diff: number) => (diff <= 5 ? 3 : diff <= 15 ? 2 : diff <= 25 ? 1 : 0)

function startRound(s: S) {
  s.target = turnOf(s)
  Object.assign(s, { phase: 'rate', prompt: fill(s.hidden.deck[s.round], nameOf(s, s.target)), submitted: [], values: [], avg: 0, guess: null, gain: 0 })
  s.hidden.values = {}
  s.hidden.avg = 0
}

function toGuess(s: S) {
  const vals = Object.values(s.hidden.values)
  s.hidden.avg = vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 50
  s.phase = 'guess'
}

function toReveal(s: S) {
  s.avg = s.hidden.avg
  s.values = Object.values(s.hidden.values).sort((x, y) => x - y)
  s.phase = 'reveal'
}

const def: GameDef<S> = {
  setup(players, opts, ctx) {
    const s = base(players, roundsOf(opts, 6), 'rate') as S
    s.order = shuffle(players.map((p) => p.id))
    s.hidden = { deck: deck(s, ctx, prompts(ctx, content, !!opts.spicy), s.rounds), values: {}, avg: 0 }
    startRound(s)
    return s
  },
  act(s, a, by) {
    switch (a.t) {
      case 'rate':
        check(s.phase === 'rate' && isPlayer(s, by) && by !== s.target && !s.submitted.includes(by))
        s.hidden.values[by] = int(a.v, 0, 100)
        s.submitted.push(by)
        if (s.submitted.length === s.players.length - 1) toGuess(s)
        return s
      case 'guess':
        check(s.phase === 'guess' && by === s.target)
        s.guess = int(a.v, 0, 100)
        s.gain = points(Math.abs(s.guess - s.hidden.avg))
        s.scores[s.target] += s.gain
        toReveal(s)
        return s
      case 'force':
        check(s.phase === 'rate' || s.phase === 'guess')
        if (s.phase === 'rate') toGuess(s)
        else toReveal(s)
        return s
      case 'next':
        check(s.phase === 'reveal')
        s.round++
        if (s.round >= s.rounds) s.done = true
        else startRound(s)
        return s
    }
    return fail('Action inconnue')
  },
  pending(s) {
    if (s.phase === 'rate') return { players: others(s, s.target).filter((id) => !s.submitted.includes(id)), secret: true }
    if (s.phase === 'guess') return { players: [s.target], secret: false }
    return { players: [], secret: false }
  },
}
export default def
