import { base, check, roundsOf, shuffle } from '../engine.ts'
import type { BaseState, GameDef } from '../types.ts'
import { GAMES } from './meta.ts'
import bombe from './bombe.ts'
import classement from './classement.ts'
import compte from './compte.ts'
import copain from './copain.ts'
import jauge from './jauge.ts'
import miroir from './miroir.ts'
import petitbac from './petitbac.ts'
import pilepoil from './pilepoil.ts'
import pitch from './pitch.ts'
import proces from './proces.ts'
import quitte from './quitte.ts'
import telepathie from './telepathie.ts'

export const SUBS: Record<string, GameDef> = { bombe, classement, compte, copain, jauge, miroir, petitbac, pilepoil, pitch, proces, quitte, telepathie }

export type S = BaseState & {
  phase: 'intro' | 'play'
  queue: string[]
  subId: string
  sub: BaseState
  hidden: { subs: BaseState[] }
}

const def: GameDef<S> = {
  setup(players, opts, ctx) {
    const s = base(players, roundsOf(opts, 10), 'intro') as S
    const eligible = GAMES.filter((g) => g.marathon && SUBS[g.id] && players.length >= g.min).map((g) => g.id)
    check(eligible.length, 'Pas assez de joueurs')
    const queue: string[] = []
    let bag: string[] = []
    while (queue.length < s.rounds) {
      if (!bag.length) bag = shuffle(eligible)
      const next = bag[0] === queue.at(-1) && bag.length > 1 ? bag.splice(1, 1)[0] : bag.shift()!
      queue.push(next)
    }
    const used = new Set(ctx.used)
    const subs = queue.map((id) => {
      const st = SUBS[id].setup(players, { rounds: 1, spicy: !!opts.spicy }, { used, custom: [], customOnly: false })
      st.used?.forEach((u: string) => used.add(u))
      return st
    })
    s.used = subs.flatMap((st) => st.used ?? [])
    Object.assign(s, { queue, subId: queue[0], sub: subs[0] })
    s.hidden = { subs: subs.slice(1) }
    return s
  },
  act(s, a, by) {
    if (s.phase === 'intro') {
      check(a.t === 'next' || a.t === 'force')
      s.phase = 'play'
      return s
    }
    const def = SUBS[s.subId]
    s.sub = def.act(s.sub, a, by)
    s.sub.step = (s.sub.step ?? 0) + 1
    if (s.sub.done) {
      for (const [id, n] of Object.entries<number>(s.sub.scores)) s.scores[id] += n
      if (++s.round >= s.rounds) s.done = true
      else Object.assign(s, { phase: 'intro', subId: s.queue[s.round], sub: s.hidden.subs.shift()! })
    }
    return s
  },
  pending: (s) => (s.phase === 'play' ? SUBS[s.subId].pending(s.sub) : { players: [], secret: false }),
  alarm: (s) => (s.phase === 'play' ? (SUBS[s.subId].alarm?.(s.sub) ?? null) : null),
}
export default def
