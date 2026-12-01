import { base, check, deck, fail, isPlayer, pick, prompts, roundsOf } from '../engine.ts'
import type { BaseState, GameDef, PlayerId } from '../types.ts'
import content from '../content/proces.ts'

export type S = BaseState & {
  phase: 'vote' | 'defense' | 'verdict' | 'result'
  charge: string
  submitted: PlayerId[]
  accused: PlayerId | null
  /** votes received per player, shown from the defense phase on */
  tally: Record<PlayerId, number>
  majority: PlayerId[]
  guilty: number
  innocent: number
  acquitted: boolean
  hidden: { deck: string[]; votes: Record<PlayerId, PlayerId>; verdicts: Record<PlayerId, boolean> }
}

function startRound(s: S) {
  Object.assign(s, { phase: 'vote', charge: s.hidden.deck[s.round], submitted: [], accused: null, tally: {}, majority: [], guilty: 0, innocent: 0, acquitted: false })
  s.hidden.votes = {}
  s.hidden.verdicts = {}
}

function toDefense(s: S) {
  const tally: Record<PlayerId, number> = {}
  for (const v of Object.values(s.hidden.votes)) tally[v] = (tally[v] ?? 0) + 1
  const max = Math.max(0, ...Object.values(tally))
  const top = Object.keys(tally).filter((id) => tally[id] === max)
  s.accused = top.length ? pick(top) : pick(s.players).id
  s.tally = tally
  s.majority = Object.entries(s.hidden.votes).filter(([, v]) => v === s.accused).map(([id]) => id)
  for (const id of s.majority) s.scores[id] += 1
  Object.assign(s, { phase: 'defense', submitted: [] })
}

function toResult(s: S) {
  const v = Object.values(s.hidden.verdicts)
  s.guilty = v.filter(Boolean).length
  s.innocent = v.length - s.guilty
  s.acquitted = s.innocent >= s.guilty // tie: benefit of the doubt
  if (s.acquitted && s.accused) s.scores[s.accused] += 3
  s.phase = 'result'
}

const def: GameDef<S> = {
  setup(players, opts, ctx) {
    const s = base(players, roundsOf(opts, 6), 'vote') as S
    s.hidden = { deck: deck(s, ctx, prompts(ctx, content, !!opts.spicy), s.rounds), votes: {}, verdicts: {} }
    startRound(s)
    return s
  },
  act(s, a, by) {
    switch (a.t) {
      case 'vote':
        check(s.phase === 'vote' && isPlayer(s, by) && !s.submitted.includes(by) && isPlayer(s, a.vote) && a.vote !== by, 'Vote invalide')
        s.hidden.votes[by] = a.vote
        s.submitted.push(by)
        if (s.submitted.length === s.players.length) toDefense(s)
        return s
      case 'verdict':
        check(s.phase === 'verdict' && isPlayer(s, by) && by !== s.accused && !s.submitted.includes(by) && typeof a.guilty === 'boolean')
        s.hidden.verdicts[by] = a.guilty
        s.submitted.push(by)
        if (s.submitted.length === s.players.length - 1) toResult(s)
        return s
      case 'force':
        check(s.phase === 'vote' || s.phase === 'verdict')
        if (s.phase === 'vote') toDefense(s)
        else toResult(s)
        return s
      case 'next':
        check(s.phase === 'defense' || s.phase === 'result')
        if (s.phase === 'defense') s.phase = 'verdict'
        else if (++s.round >= s.rounds) s.done = true
        else startRound(s)
        return s
    }
    return fail('Action inconnue')
  },
  pending(s) {
    const ids = s.players.map((p) => p.id).filter((id) => !s.submitted.includes(id))
    if (s.phase === 'vote') return { players: ids, secret: true }
    if (s.phase === 'verdict') return { players: ids.filter((id) => id !== s.accused), secret: true }
    return { players: [], secret: false }
  },
}
export default def
