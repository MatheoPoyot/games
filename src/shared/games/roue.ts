import { base, check, clean, fail, isPlayer } from '../engine.ts'
import type { BaseState, GameDef } from '../types.ts'

export type Segment = { label: string; weight: number }
export type S = BaseState & {
  phase: 'edit' | 'spin'
  title: string
  segments: Segment[]
  spinId: number
  result: number | null
  history: string[]
}

/** Trust boundary for wheels coming from a client. */
export function cleanSegments(x: unknown): Segment[] | null {
  if (!Array.isArray(x) || x.length < 2 || x.length > 24) return null
  const out = x.map((s) => {
    const label = clean(s?.label, 40)
    const w = Number(s?.weight)
    return { label, weight: Number.isInteger(w) && w >= 1 && w <= 10 ? w : 1 }
  })
  return out.every((s) => s.label) ? out : null
}

export function spinIndex(segs: Segment[], r = Math.random()): number {
  const total = segs.reduce((a, s) => a + s.weight, 0)
  let x = r * total
  for (let i = 0; i < segs.length; i++) if ((x -= segs[i].weight) < 0) return i
  return segs.length - 1
}

const def: GameDef<S> = {
  setup(players, opts) {
    const s = base(players, 0, 'edit') as S
    const segs = cleanSegments(opts.segments)
    Object.assign(s, {
      title: clean(opts.title, 60) || 'Qui commence ?',
      segments: segs ?? players.map((p) => ({ label: p.name, weight: 1 })),
      spinId: 0,
      result: null,
      history: [],
    })
    if (s.segments.length < 2) s.segments = [{ label: 'Oui', weight: 1 }, { label: 'Non', weight: 1 }]
    return s
  },
  act(s, a, by) {
    check(isPlayer(s, by)) // spectators watch, they do not spin
    switch (a.t) {
      case 'set': {
        const segs = cleanSegments(a.segments)
        check(segs, 'Il faut entre 2 et 24 cases, toutes nommées')
        Object.assign(s, { segments: segs, title: clean(a.title, 60) || 'Ma roue', phase: 'spin', result: null })
        return s
      }
      case 'spin':
        check(s.phase === 'spin')
        s.result = spinIndex(s.segments)
        s.spinId++
        s.history = [s.segments[s.result].label, ...s.history].slice(0, 8)
        return s
      case 'edit':
        s.phase = 'edit'
        return s
      case 'finish':
        s.done = true
        return s
    }
    return fail('Action inconnue')
  },
  pending: () => ({ players: [], secret: false }),
}
export default def
