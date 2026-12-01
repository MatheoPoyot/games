import { base, check, deck, fail, fill, isPlayer, nameOf, others, prompts, roundsOf, shuffle, text, turnOf } from '../engine.ts'
import type { BaseState, GameDef, PlayerId } from '../types.ts'
import content from '../content/copain.ts'

export type S = BaseState & {
  phase: 'write' | 'judge' | 'reveal'
  order: PlayerId[]
  target: PlayerId
  prompt: string
  submitted: PlayerId[]
  /** shown from the judge phase on */
  truth: string | null
  answers: { pid: PlayerId; text: string }[]
  correct: PlayerId[]
  hidden: { deck: string[]; texts: Record<PlayerId, string> }
}

function startRound(s: S) {
  s.target = turnOf(s)
  Object.assign(s, { phase: 'write', prompt: fill(s.hidden.deck[s.round], nameOf(s, s.target)), submitted: [], truth: null, answers: [], correct: [] })
  s.hidden.texts = {}
}

function toJudge(s: S) {
  s.truth = s.hidden.texts[s.target] ?? null
  s.answers = shuffle(others(s, s.target).filter((id) => s.hidden.texts[id] !== undefined).map((pid) => ({ pid, text: s.hidden.texts[pid] })))
  s.phase = 'judge'
}

function judge(s: S, correct: PlayerId[]) {
  s.correct = correct
  for (const id of correct) s.scores[id] += 1
  if (correct.length) s.scores[s.target] += 1
  s.phase = 'reveal'
}

const def: GameDef<S> = {
  setup(players, opts, ctx) {
    const s = base(players, roundsOf(opts, 6), 'write') as S
    s.order = shuffle(players.map((p) => p.id))
    s.hidden = { deck: deck(s, ctx, prompts(ctx, content, !!opts.spicy), s.rounds), texts: {} }
    startRound(s)
    return s
  },
  act(s, a, by) {
    switch (a.t) {
      case 'write':
        check(s.phase === 'write' && isPlayer(s, by) && !s.submitted.includes(by))
        s.hidden.texts[by] = text(a.text, 80)
        s.submitted.push(by)
        if (s.submitted.length === s.players.length) toJudge(s)
        return s
      case 'judge': {
        check(s.phase === 'judge' && by === s.target && Array.isArray(a.correct))
        const valid = new Set(s.answers.map((x) => x.pid))
        judge(s, [...new Set(a.correct as PlayerId[])].filter((id) => valid.has(id)))
        return s
      }
      case 'force':
        check(s.phase === 'write' || s.phase === 'judge')
        if (s.phase === 'write') toJudge(s)
        else judge(s, [])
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
    if (s.phase === 'write') return { players: s.players.map((p) => p.id).filter((id) => !s.submitted.includes(id)), secret: true }
    if (s.phase === 'judge') return { players: [s.target], secret: false }
    return { players: [], secret: false }
  },
}
export default def
