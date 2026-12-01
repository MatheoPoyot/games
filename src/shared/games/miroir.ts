import { base, check, deck, fail, int, isPlayer, prompts, roundsOf } from '../engine.ts'
import type { BaseState, GameDef, PlayerId } from '../types.ts'
import content from '../content/miroir.ts'

export type S = BaseState & {
  phase: 'vote' | 'reveal'
  prompt: string
  submitted: PlayerId[]
  /** at reveal: votes received, prediction and points for each player */
  results: { pid: PlayerId; votes: number; guess: number | null; gain: number; voters: PlayerId[] }[]
  hidden: { deck: string[]; votes: Record<PlayerId, { vote: PlayerId; guess: number }> }
}

function reveal(s: S) {
  const votes = Object.entries(s.hidden.votes)
  s.results = s.players
    .map((p) => {
      const voters = votes.filter(([, v]) => v.vote === p.id).map(([id]) => id)
      const guess = s.hidden.votes[p.id]?.guess ?? null
      const off = guess === null ? 99 : Math.abs(guess - voters.length)
      const gain = off === 0 ? 2 : off === 1 ? 1 : 0
      s.scores[p.id] += gain
      return { pid: p.id, votes: voters.length, guess, gain, voters }
    })
    .sort((a, b) => b.votes - a.votes)
  s.phase = 'reveal'
}

const def: GameDef<S> = {
  setup(players, opts, ctx) {
    const s = base(players, roundsOf(opts, 6), 'vote') as S
    s.hidden = { deck: deck(s, ctx, prompts(ctx, content, !!opts.spicy), s.rounds), votes: {} }
    Object.assign(s, { prompt: s.hidden.deck[0], submitted: [], results: [] })
    return s
  },
  act(s, a, by) {
    switch (a.t) {
      case 'vote':
        check(s.phase === 'vote' && isPlayer(s, by) && !s.submitted.includes(by) && isPlayer(s, a.vote))
        s.hidden.votes[by] = { vote: a.vote, guess: int(a.guess, 0, s.players.length) }
        s.submitted.push(by)
        if (s.submitted.length === s.players.length) reveal(s)
        return s
      case 'force':
        check(s.phase === 'vote')
        reveal(s)
        return s
      case 'next':
        check(s.phase === 'reveal')
        s.round++
        s.hidden.votes = {}
        if (s.round >= s.rounds) s.done = true
        else Object.assign(s, { phase: 'vote', prompt: s.hidden.deck[s.round], submitted: [], results: [] })
        return s
    }
    return fail('Action inconnue')
  },
  pending: (s) =>
    s.phase === 'vote'
      ? { players: s.players.map((p) => p.id).filter((id) => !s.submitted.includes(id)), secret: true }
      : { players: [], secret: false },
}
export default def
