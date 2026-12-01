import { base, check, deck, fail, int, isPlayer, others, prompts, roundsOf, shuffle, turnOf } from '../engine.ts'
import type { BaseState, GameDef, PlayerId } from '../types.ts'
import content from '../content/classement.ts'

export type S = BaseState & {
  phase: 'rank' | 'guess' | 'reveal'
  order: PlayerId[]
  judge: PlayerId
  ranking: PlayerId[]
  options: string[]
  submitted: PlayerId[]
  /** at reveal */
  answer: number | null
  picks: Record<PlayerId, number>
  private: Record<PlayerId, { question: string }>
  hidden: { rounds: { answer: number; options: string[] }[]; picks: Record<PlayerId, number> }
}

function startRound(s: S) {
  s.judge = turnOf(s)
  const r = s.hidden.rounds[s.round]
  Object.assign(s, { phase: 'rank', ranking: [], options: r.options, submitted: [], answer: null, picks: {} })
  s.private = { [s.judge]: { question: r.options[r.answer] } }
  s.hidden.picks = {}
}

function reveal(s: S) {
  const { answer } = s.hidden.rounds[s.round]
  s.answer = answer
  s.picks = s.hidden.picks
  for (const [id, p] of Object.entries(s.picks))
    if (p === answer) {
      s.scores[id] += 1
      s.scores[s.judge] += 1
    }
  s.phase = 'reveal'
}

const def: GameDef<S> = {
  setup(players, opts, ctx) {
    const s = base(players, roundsOf(opts, 6), 'rank') as S
    s.order = shuffle(players.map((p) => p.id))
    const pool = prompts(ctx, content, !!opts.spicy)
    const decoys = [...content.soft, ...pool]
    const rounds = deck(s, ctx, pool, s.rounds).map((q) => {
      const options = shuffle([q, ...shuffle([...new Set(decoys)].filter((d) => d !== q)).slice(0, 3)])
      return { options, answer: options.indexOf(q) }
    })
    s.hidden = { rounds, picks: {} }
    startRound(s)
    return s
  },
  act(s, a, by) {
    switch (a.t) {
      case 'rank': {
        check(s.phase === 'rank' && by === s.judge && Array.isArray(a.ranking))
        const want = others(s, s.judge)
        const got = a.ranking as PlayerId[]
        check(got.length === want.length && new Set(got).size === got.length && got.every((id) => want.includes(id)), 'Classe tout le monde')
        Object.assign(s, { ranking: got, phase: 'guess' })
        return s
      }
      case 'guess':
        check(s.phase === 'guess' && isPlayer(s, by) && by !== s.judge && !s.submitted.includes(by))
        s.hidden.picks[by] = int(a.pick, 0, s.options.length - 1)
        s.submitted.push(by)
        if (s.submitted.length === s.players.length - 1) reveal(s)
        return s
      case 'force':
        check(s.phase === 'rank' || s.phase === 'guess')
        if (s.phase === 'rank') Object.assign(s, { ranking: shuffle(others(s, s.judge)), phase: 'guess' })
        else reveal(s)
        return s
      case 'next':
        check(s.phase === 'reveal')
        if (++s.round >= s.rounds) s.done = true
        else startRound(s)
        return s
    }
    return fail('Action inconnue')
  },
  pending(s) {
    if (s.phase === 'rank') return { players: [s.judge], secret: true }
    if (s.phase === 'guess') return { players: others(s, s.judge).filter((id) => !s.submitted.includes(id)), secret: true }
    return { players: [], secret: false }
  },
}
export default def
