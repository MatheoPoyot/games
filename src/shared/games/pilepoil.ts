import { base, check, draw, fail, hid, int, isPlayer, roundsOf, shuffle, turnOf } from '../engine.ts'
import type { BaseState, GameDef, PlayerId } from '../types.ts'
import { themes } from '../content/pilepoil.ts'

type Theme = [string, string, string]
type Kind = 'plusmoins' | 'echelle'

export type S = BaseState & {
  phase: 'pick' | 'guess' | 'see' | 'order' | 'result'
  kind: Kind
  order: PlayerId[]
  master: PlayerId | null
  guesser: PlayerId | null
  guesses: { pid: PlayerId; v: number; hint: 'plus' | 'moins' | 'pile' }[]
  lo: number
  hi: number
  theme: Theme | null
  acked: PlayerId[]
  ranking: PlayerId[]
  numbers: Record<PlayerId, number>
  perfect: boolean
  winner: PlayerId | null
  private: Record<PlayerId, { n: number }>
  hidden: { kinds: Kind[]; themes: Theme[]; secret: number; numbers: Record<PlayerId, number> }
}

/** "Animaux ; 1 = mignon ; 20 = terrifiant" → theme tuple */
export function parseTheme(line: string): Theme | null {
  const [t, lo, hi] = line.split(';').map((x) => x.replace(/^\s*(1|20)\s*[=:]\s*/, '').trim())
  return t && lo && hi ? [t, lo, hi] : null
}

const guessers = (s: S) => {
  const i = s.order.indexOf(s.master!)
  return [...s.order.slice(i + 1), ...s.order.slice(0, i)]
}

function startRound(s: S) {
  const kind = s.hidden.kinds[s.round]
  Object.assign(s, { kind, master: null, guesser: null, guesses: [], lo: 1, hi: 20, theme: null, acked: [], ranking: [], numbers: {}, perfect: false, winner: null, private: {} })
  if (kind === 'plusmoins') {
    s.master = turnOf(s)
    s.phase = 'pick'
  } else {
    const nums = shuffle(Array.from({ length: 20 }, (_, i) => i + 1)).slice(0, s.players.length)
    s.hidden.numbers = Object.fromEntries(s.players.map((p, i) => [p.id, nums[i]]))
    s.private = Object.fromEntries(s.players.map((p) => [p.id, { n: s.hidden.numbers[p.id] }]))
    s.theme = s.hidden.themes.shift() ?? themes[0]
    s.phase = 'see'
  }
}

function endEchelle(s: S, ranking: PlayerId[]) {
  s.ranking = ranking
  s.numbers = s.hidden.numbers
  s.perfect = ranking.every((id, i) => i === 0 || s.numbers[ranking[i - 1]] < s.numbers[id])
  if (s.perfect) for (const p of s.players) s.scores[p.id] += 2
  s.private = {}
  s.phase = 'result'
}

const def: GameDef<S> = {
  setup(players, opts, ctx) {
    const s = base(players, roundsOf(opts, 6), 'pick') as S
    s.order = shuffle(players.map((p) => p.id))
    const mode = ['plusmoins', 'echelle'].includes(opts.mode) ? opts.mode : 'mix'
    const first = Math.random() < 0.5 ? 0 : 1
    const kinds = Array.from({ length: s.rounds }, (_, i) => (mode === 'mix' ? (['plusmoins', 'echelle'] as const)[(i + first) % 2] : mode)) as Kind[]
    const own = ctx.custom.map(parseTheme).filter((t): t is Theme => !!t)
    const pool = ctx.customOnly && own.length ? own : [...themes, ...own]
    const picked = draw(pool, kinds.filter((k) => k === 'echelle').length, ctx.used, (t) => hid(t.join('|')))
    s.used = picked.map((t) => hid(t.join('|')))
    s.hidden = { kinds, themes: picked, secret: 0, numbers: {} }
    startRound(s)
    return s
  },
  act(s, a, by) {
    switch (a.t) {
      case 'pick':
        check(s.phase === 'pick' && by === s.master)
        s.hidden.secret = int(a.n, 1, 20)
        s.private = { [by]: { n: s.hidden.secret } }
        Object.assign(s, { phase: 'guess', guesser: guessers(s)[0] })
        return s
      case 'guess': {
        check(s.phase === 'guess' && by === s.guesser)
        const v = int(a.v, s.lo, s.hi) // only values still possible: at most 20 guesses per round
        const hint = v === s.hidden.secret ? 'pile' : v < s.hidden.secret ? 'plus' : 'moins'
        s.guesses.push({ pid: by, v, hint })
        if (hint === 'plus') s.lo = Math.max(s.lo, v + 1)
        if (hint === 'moins') s.hi = Math.min(s.hi, v - 1)
        if (hint === 'pile') {
          s.winner = by
          s.scores[by] += 3
          s.scores[s.master!] += s.guesses.length - 1
          Object.assign(s, { phase: 'result', numbers: { [s.master!]: s.hidden.secret }, private: {} })
        } else {
          const g = guessers(s)
          s.guesser = g[s.guesses.length % g.length]
        }
        return s
      }
      case 'ack':
        check(s.phase === 'see' && isPlayer(s, by) && !s.acked.includes(by))
        s.acked.push(by)
        if (s.acked.length === s.players.length) s.phase = 'order'
        return s
      case 'order': {
        check(s.phase === 'order' && isPlayer(s, by) && Array.isArray(a.ids))
        const ids = a.ids as PlayerId[]
        check(ids.length === s.players.length && new Set(ids).size === ids.length && ids.every((id) => isPlayer(s, id)), 'Range tout le monde')
        endEchelle(s, ids)
        return s
      }
      case 'force':
        check(s.phase !== 'result')
        if (s.phase === 'see') s.phase = 'order'
        else if (s.phase === 'order') endEchelle(s, s.players.map((p) => p.id))
        else Object.assign(s, { phase: 'result', numbers: s.master ? { [s.master]: s.hidden.secret } : {}, private: {} })
        return s
      case 'next':
        check(s.phase === 'result')
        if (++s.round >= s.rounds) s.done = true
        else startRound(s)
        return s
    }
    return fail('Action inconnue')
  },
  pending(s) {
    if (s.phase === 'pick') return { players: [s.master!], secret: true }
    if (s.phase === 'guess') return { players: [s.guesser!], secret: false }
    if (s.phase === 'see') return { players: s.players.map((p) => p.id).filter((id) => !s.acked.includes(id)), secret: true }
    return { players: [], secret: false }
  },
}
export default def
