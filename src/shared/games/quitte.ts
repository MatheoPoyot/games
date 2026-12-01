import { base, check, draw, fail, hid, int, roundsOf, shuffle, turnOf } from '../engine.ts'
import type { BaseState, GameDef, PlayerId } from '../types.ts'
import bank, { type Q } from '../content/quitte.ts'
import { TRIVIA_CATS } from './meta.ts'

type Level = 1 | 2 | 3
export const MAX_STREAK = 6

export type S = BaseState & {
  phase: 'cat' | 'question' | 'decide' | 'result'
  order: PlayerId[]
  player: PlayerId
  cats: string[]
  cat: string | null
  q: { q: string; choices: string[]; level: Level } | null
  picked: number | null
  answer: number | null
  pot: number
  streak: number
  outcome: 'banked' | 'lost' | 'max' | null
  hidden: { allowed: string[]; decks: Record<string, Record<Level, Q[]>>; answer: number }
}

const levelOf = (streak: number): Level => (streak < 1 ? 1 : streak < 3 ? 2 : 3)
const offer = (s: S) => shuffle(s.hidden.allowed).slice(0, Math.min(2, s.hidden.allowed.length))

/** Category choice, skipped when only one category is enabled. */
function choose(s: S) {
  Object.assign(s, { phase: 'cat', cats: offer(s), q: null, picked: null, answer: null })
  if (s.cats.length === 1) ask(s, s.cats[0])
}

function startTurn(s: S) {
  s.player = turnOf(s)
  Object.assign(s, { cat: null, pot: 0, streak: 0, outcome: null })
  choose(s)
}

function ask(s: S, cat: string) {
  const want = levelOf(s.streak)
  const decks = s.hidden.decks[cat]
  const level = ([want, 2, 1, 3] as Level[]).find((l) => decks[l].length) ?? want
  // decks are pre-ordered fresh-first; refill from the bank once a deck is exhausted
  if (!decks[level].length) decks[level] = shuffle(bank[cat][level])
  const [q, good, ...bad] = decks[level].shift()!
  const choices = shuffle([good, ...bad])
  s.used = [...(s.used ?? []), hid(q)]
  s.hidden.answer = choices.indexOf(good)
  Object.assign(s, { phase: 'question', cat, q: { q, choices, level }, picked: null, answer: null })
}

function finish(s: S, outcome: S['outcome']) {
  if (outcome !== 'lost') s.scores[s.player] += s.pot
  else s.pot = 0
  Object.assign(s, { outcome, phase: 'result' })
}

const def: GameDef<S> = {
  setup(players, opts, ctx) {
    const perPlayer = roundsOf(opts, 3)
    const s = base(players, perPlayer * players.length, 'cat') as S
    const allowed = TRIVIA_CATS.map((c) => c.value).filter((c) => !Array.isArray(opts.cats) || !opts.cats.length || opts.cats.includes(c))
    const decks = Object.fromEntries(
      allowed.map((c) => [c, Object.fromEntries(([1, 2, 3] as Level[]).map((l) => [l, draw(bank[c][l], bank[c][l].length, ctx.used, (q) => hid(q[0]))]))]),
    ) as S['hidden']['decks']
    s.order = shuffle(players.map((p) => p.id))
    s.hidden = { allowed, decks, answer: -1 }
    s.used = []
    startTurn(s)
    return s
  },
  act(s, a, by) {
    if (a.t === 'next') {
      check(s.phase === 'result')
      if (++s.round >= s.rounds) s.done = true
      else startTurn(s)
      return s
    }
    if (a.t === 'force') {
      check(s.phase !== 'result')
      finish(s, 'banked')
      return s
    }
    check(by === s.player, 'Ce n’est pas ton tour')
    switch (a.t) {
      case 'cat':
        check(s.phase === 'cat' && s.cats.includes(a.cat))
        ask(s, a.cat)
        return s
      case 'answer': {
        check(s.phase === 'question' && s.q !== null)
        s.picked = int(a.pick, 0, s.q!.choices.length - 1)
        s.answer = s.hidden.answer
        if (s.picked !== s.answer) finish(s, 'lost')
        else {
          s.pot = s.pot ? s.pot * 2 : 1
          s.streak++
          if (s.streak >= MAX_STREAK) finish(s, 'max')
          else s.phase = 'decide'
        }
        return s
      }
      case 'bank':
        check(s.phase === 'decide')
        finish(s, 'banked')
        return s
      case 'continue':
        check(s.phase === 'decide')
        choose(s)
        return s
    }
    return fail('Action inconnue')
  },
  pending: (s) => (s.phase === 'result' ? { players: [], secret: false } : { players: [s.player], secret: false }),
}
export default def
