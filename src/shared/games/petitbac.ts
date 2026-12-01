import { base, check, clean, draw, fail, hid, isPlayer, normalize, pick, roundsOf, shuffle } from '../engine.ts'
import type { BaseState, GameDef, PlayerId } from '../types.ts'
import categories from '../content/petitbac.ts'

const EASY = 'ABCDEFGHIJLMNOPRSTUV'
const HARD = 'KQWXYZ'

export type S = BaseState & {
  phase: 'write' | 'review'
  letter: string
  cats: string[]
  time: number
  submitted: PlayerId[]
  /** who shouted "Stop !" (online): the others' phones send what they have */
  stopped: PlayerId | null
  answers: Record<PlayerId, string[]>
  /** "pid:index" answers refused by the table */
  rejected: string[]
  hidden: { rounds: { letter: string; cats: string[] }[]; answers: Record<PlayerId, string[]> }
}

const fold = (x: string) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase()

/** Points per answer: unique valid answer 2, shared 1, wrong letter / empty / refused 0. */
export function results(s: Pick<S, 'letter' | 'cats' | 'answers' | 'rejected'>) {
  const pts: Record<PlayerId, number[]> = {}
  s.cats.forEach((_, i) => {
    const ok = Object.entries(s.answers).filter(([pid, a]) => a[i] && fold(a[i])[0] === s.letter.toLowerCase() && !s.rejected.includes(`${pid}:${i}`))
    const key = (x: string) => normalize(x) || fold(x) // "Les Lions" = "lion"
    const count = new Map<string, number>()
    for (const [, a] of ok) count.set(key(a[i]), (count.get(key(a[i])) ?? 0) + 1)
    for (const pid of Object.keys(s.answers)) (pts[pid] ??= [])[i] = 0
    for (const [pid, a] of ok) pts[pid][i] = count.get(key(a[i]))! > 1 ? 1 : 2
  })
  return pts
}

function review(s: S) {
  s.answers = s.hidden.answers
  s.phase = 'review'
}

function startRound(s: S) {
  const r = s.hidden.rounds[s.round]
  Object.assign(s, { phase: 'write', letter: r.letter, cats: r.cats, submitted: [], stopped: null, answers: {}, rejected: [] })
  s.hidden.answers = {}
}

const def: GameDef<S> = {
  setup(players, opts, ctx) {
    const s = base(players, roundsOf(opts, 5), 'write') as S
    const n = [5, 6, 8].includes(opts.ncats) ? opts.ncats : 6
    s.time = [60, 90, 120, 180].includes(opts.time) ? opts.time : 90
    const own = ctx.custom.filter(Boolean)
    const pool = ctx.customOnly && own.length >= n ? own : [...new Set([...categories, ...own])]
    const letters = shuffle([...(opts.hard ? EASY + HARD : EASY)])
    s.used = []
    const rounds = Array.from({ length: s.rounds }, (_, i) => {
      const cats = draw(pool, n, new Set([...ctx.used, ...s.used!]), hid)
      s.used!.push(...cats.map(hid))
      return { letter: letters[i % letters.length] ?? pick([...EASY]), cats }
    })
    s.hidden = { rounds, answers: {} }
    startRound(s)
    return s
  },
  act(s, a, by) {
    switch (a.t) {
      case 'submit': {
        check(s.phase === 'write' && isPlayer(s, by) && !s.submitted.includes(by) && Array.isArray(a.answers))
        const answers = s.cats.map((_, i) => clean((a.answers as unknown[])[i] ?? '', 30))
        if (a.stop) {
          check(answers.every(Boolean), 'Remplis toutes les catégories avant de crier Stop')
          s.stopped ??= by
        }
        s.hidden.answers[by] = answers
        s.submitted.push(by)
        if (s.submitted.length === s.players.length) review(s)
        return s
      }
      case 'reject': {
        check(s.phase === 'review' && isPlayer(s, by) && isPlayer(s, a.pid) && Number.isInteger(a.i) && a.i >= 0 && a.i < s.cats.length)
        const key = `${a.pid}:${a.i}`
        s.rejected = s.rejected.includes(key) ? s.rejected.filter((k) => k !== key) : [...s.rejected, key]
        return s
      }
      case 'force':
        check(s.phase === 'write')
        review(s)
        return s
      case 'next': {
        check(s.phase === 'review')
        for (const [pid, p] of Object.entries(results(s))) s.scores[pid] += p.reduce((x, y) => x + y, 0)
        if (++s.round >= s.rounds) s.done = true
        else startRound(s)
        return s
      }
    }
    return fail('Action inconnue')
  },
  pending: (s) =>
    s.phase === 'write'
      ? { players: s.players.map((p) => p.id).filter((id) => !s.submitted.includes(id)), secret: true }
      : { players: [], secret: false },
}
export default def
