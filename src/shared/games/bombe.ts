import { base, check, draw, fail, hid, pick, roundsOf, shuffle } from '../engine.ts'
import type { BaseState, GameDef, PlayerId } from '../types.ts'
import cards from '../content/bombe.ts'

export type Where = 'partout' | 'debut' | 'milieu' | 'fin'
const POS: Record<string, Where> = { d: 'debut', m: 'milieu', f: 'fin' }
/** Fuse length range, in seconds. */
export const FUSES: Record<string, [number, number]> = { courte: [10, 25], normale: [15, 45], longue: [30, 70] }

export type S = BaseState & {
  phase: 'ready' | 'live' | 'boom'
  order: PlayerId[]
  syllable: string
  where: Where
  holder: PlayerId
  passes: number
  loser: PlayerId | null
  hidden: { deck: [string, Where][]; at: number; fuse: [number, number] }
}

function card(s: S) {
  ;[s.syllable, s.where] = s.hidden.deck[s.round]
  Object.assign(s, { phase: 'ready', passes: 0, loser: null })
}

function boom(s: S) {
  s.loser = s.holder
  for (const p of s.players) if (p.id !== s.holder) s.scores[p.id] += 1
  s.phase = 'boom'
}

function light(s: S) {
  const [min, max] = s.hidden.fuse
  s.hidden.at = Date.now() + (min + Math.random() * (max - min)) * 1000
  s.phase = 'live'
}

const next = (s: S) => s.order[(s.order.indexOf(s.holder) + 1) % s.order.length]

const def: GameDef<S> = {
  setup(players, opts, ctx) {
    const s = base(players, roundsOf(opts, 8), 'ready') as S
    s.order = shuffle(players.map((p) => p.id))
    const mode = ['facile', 'pro', 'mix'].includes(opts.mode) ? opts.mode : 'facile'
    const picked = draw(cards, s.rounds, ctx.used, hid)
    s.used = picked.map(hid)
    const deck = picked.map((c, i): [string, Where] => {
      const [syl, pos] = c.split(':')
      const imposed = mode === 'pro' || (mode === 'mix' && i % 2 === 1)
      return [syl, imposed ? POS[pick([...pos])] : 'partout']
    })
    s.hidden = { deck, at: 0, fuse: FUSES[opts.meche] ?? FUSES.normale }
    s.holder = s.order[0]
    card(s)
    return s
  },
  act(s, a, by) {
    switch (a.t) {
      case 'light':
        check(s.phase === 'ready' && by === s.holder)
        light(s)
        return s
      case 'pass':
        check(s.phase === 'live' && by === s.holder, 'Ce n’est pas toi qui as la bombe')
        s.holder = next(s)
        s.passes++
        return s
      case 'timeout':
        check(s.phase === 'live' && Date.now() >= s.hidden.at - 250, 'Pas encore')
        boom(s)
        return s
      case 'force': // the host stops waiting for an absent holder
        check(s.phase !== 'boom')
        if (s.phase === 'live') boom(s)
        else {
          s.holder = next(s) // skip the absent player: the next one gets a lit bomb
          light(s)
        }
        return s
      case 'next':
        check(s.phase === 'boom')
        if (++s.round >= s.rounds) s.done = true
        else {
          s.holder = s.loser ?? s.holder // the one who exploded starts the next round
          card(s)
        }
        return s
    }
    return fail('Action inconnue')
  },
  pending: (s) => (s.phase === 'boom' ? { players: [], secret: false } : { players: [s.holder], secret: false }),
  alarm: (s) => (s.phase === 'live' ? s.hidden.at : null),
}
export default def
