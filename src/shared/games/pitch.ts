import { base, check, draw, fail, hid, isPlayer, pick, roundsOf, shuffle, turnOf } from '../engine.ts'
import type { BaseState, GameDef, PlayerId } from '../types.ts'
import { constraints, pitches, titles } from '../content/pitch.ts'

type Round = { kind: 'ecrit' | 'maison'; title: string; pitch?: string; constraint?: string }

export type S = BaseState & {
  phase: 'play' | 'result'
  order: PlayerId[]
  lead: PlayerId
  kind: Round['kind']
  pitch: string | null
  constraint: string | null
  winner: PlayerId | null
  title: string | null
  private: Record<PlayerId, { title: string }>
  hidden: { rounds: Round[] }
}

function startRound(s: S) {
  s.lead = turnOf(s)
  const r = s.hidden.rounds[s.round]
  Object.assign(s, { phase: 'play', kind: r.kind, pitch: r.pitch ?? null, constraint: r.constraint ?? null, winner: null, title: null })
  s.private = { [s.lead]: { title: r.title } }
}

const def: GameDef<S> = {
  setup(players, opts, ctx) {
    const s = base(players, roundsOf(opts, 10), 'play') as S
    s.order = shuffle(players.map((p) => p.id))
    const mode = ['ecrit', 'maison'].includes(opts.mode) ? opts.mode : 'mix'
    const first = Math.random() < 0.5 ? 0 : 1
    const kinds = Array.from({ length: s.rounds }, (_, i) => (mode === 'mix' ? (['ecrit', 'maison'] as const)[(i + first) % 2] : mode)) as Round['kind'][]
    const nE = kinds.filter((k) => k === 'ecrit').length
    const written = draw(pitches, nE, ctx.used, ([t]) => hid(t))
    const own = ctx.custom.filter(Boolean)
    const pool = ctx.customOnly && own.length ? own : [...titles, ...own]
    const told = draw(pool, s.rounds - nE, ctx.used, hid)
    s.used = [...written.map(([t]) => hid(t)), ...told.map(hid)]
    s.hidden = {
      rounds: kinds.map((kind) => {
        if (kind === 'ecrit') {
          const [title, pitch] = written.shift()!
          return { kind, title, pitch }
        }
        return { kind, title: told.shift()!, constraint: pick(constraints) }
      }),
    }
    startRound(s)
    return s
  },
  act(s, a, by) {
    switch (a.t) {
      case 'found': {
        check(s.phase === 'play' && by === s.lead)
        const w = a.winner === null ? null : a.winner
        check(w === null || (isPlayer(s, w) && w !== s.lead), 'Joueur invalide')
        s.winner = w
        if (w) {
          s.scores[w] += 1
          if (s.kind === 'maison') s.scores[s.lead] += 1
        }
        Object.assign(s, { title: s.hidden.rounds[s.round].title, phase: 'result' })
        return s
      }
      case 'force':
        check(s.phase === 'play')
        Object.assign(s, { winner: null, title: s.hidden.rounds[s.round].title, phase: 'result' })
        return s
      case 'next':
        check(s.phase === 'result')
        if (++s.round >= s.rounds) s.done = true
        else startRound(s)
        return s
    }
    return fail('Action inconnue')
  },
  pending: (s) => (s.phase === 'play' ? { players: [s.lead], secret: true } : { players: [], secret: false }),
}
export default def
