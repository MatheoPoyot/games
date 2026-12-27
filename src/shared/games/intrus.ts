import { base, check, deck, fail, isPlayer, normalize, pick, roundsOf, shuffle, text } from '../engine.ts'
import type { BaseState, GameDef, PlayerId } from '../types.ts'
import pairs from '../content/intrus.ts'

export type Role = 'civil' | 'intrus' | 'sansmot'
export type S = BaseState & {
  phase: 'word' | 'clue' | 'vote' | 'guess' | 'out' | 'result'
  /** single phone: clues are spoken and the table points at someone instead of voting in secret */
  local: boolean
  written: boolean
  /** speaking order, players still in */
  alive: PlayerId[]
  turn: number
  clues: { pid: PlayerId; text: string; turn: number }[]
  submitted: PlayerId[]
  /** tie: only these can be voted for */
  runoff: PlayerId[]
  tally: Record<PlayerId, number>
  out: { pid: PlayerId; role: Role }[]
  /** what the player without a word answered, once eliminated */
  guess: { text: string; ok: boolean } | null
  /** how many infiltrators started the round */
  intrus: number
  blanks: number
  winner: Role | null
  gains: Record<PlayerId, number>
  /** revealed at the end of the round */
  words: { civil: string; intrus: string } | null
  roles: Record<PlayerId, Role> | null
  /** null: this player has no word */
  private: Record<PlayerId, { word: string | null }>
  hidden: { deck: string[]; opts: { intrus: number; sansmot: boolean }; words: { civil: string; intrus: string }; roles: Record<PlayerId, Role>; votes: Record<PlayerId, PlayerId> }
}

/** Civilians always start with a majority. */
export function counts(n: number, intrus: number, sansmot: boolean) {
  const max = Math.floor((n - 1) / 2)
  const blanks = sansmot && n >= 5 ? 1 : 0
  return { intrus: Math.min(max - blanks, intrus || 1 + Math.floor((n - 3) / 4)), blanks }
}

/** Same word, give or take one typo in a long word. */
export function sameWord(a: string, b: string) {
  const [x, y] = [a, b].map((w) => normalize(w).replaceAll(' ', ''))
  if (x === y) return x !== ''
  if (Math.min(x.length, y.length) < 5 || Math.abs(x.length - y.length) > 1) return false
  let i = 0
  while (x[i] === y[i]) i++
  return x.slice(i + 1) === y.slice(i + 1) || x.slice(i) === y.slice(i + 1) || x.slice(i + 1) === y.slice(i)
}

function startRound(s: S) {
  const ids = shuffle(s.players.map((p) => p.id))
  const { intrus, blanks } = counts(ids.length, s.hidden.opts.intrus, s.hidden.opts.sansmot)
  const [civil, odd] = shuffle(s.hidden.deck[s.round].split('|')) // either word can be the common one
  const roles = Object.fromEntries(ids.map((id, i) => [id, i < intrus ? 'intrus' : i < intrus + blanks ? 'sansmot' : 'civil'])) as Record<PlayerId, Role>
  s.hidden = { ...s.hidden, words: { civil, intrus: odd }, roles, votes: {} }
  s.private = Object.fromEntries(ids.map((id) => [id, { word: roles[id] === 'sansmot' ? null : roles[id] === 'intrus' ? odd : civil }]))
  let alive = shuffle(ids)
  if (roles[alive[0]] === 'sansmot') alive = [...alive.slice(1), alive[0]] // nobody can open without a word
  Object.assign(s, { phase: 'word', alive, turn: 1, clues: [], submitted: [], runoff: [], tally: {}, out: [], guess: null, intrus, blanks, winner: null, gains: {}, words: null, roles: null })
}

function toVote(s: S) {
  Object.assign(s, { phase: 'vote', submitted: [], tally: {} })
  s.hidden.votes = {}
}

function finish(s: S, winner: Role) {
  s.gains =
    winner === 'civil'
      ? Object.fromEntries(s.players.filter((p) => s.hidden.roles[p.id] === 'civil').map((p) => [p.id, 2]))
      : winner === 'sansmot'
        ? { [s.out.at(-1)!.pid]: 5 }
        : Object.fromEntries(s.alive.filter((id) => s.hidden.roles[id] !== 'civil').map((id) => [id, 4]))
  for (const [id, n] of Object.entries(s.gains)) s.scores[id] += n
  Object.assign(s, { phase: 'result', winner, words: s.hidden.words, roles: s.hidden.roles })
}

/** After an elimination: is the round over? */
function settle(s: S) {
  const civils = s.alive.filter((id) => s.hidden.roles[id] === 'civil').length
  if (civils === s.alive.length) finish(s, 'civil')
  else if (civils <= 1) finish(s, 'intrus')
  else s.phase = 'out'
}

function eject(s: S, pid: PlayerId) {
  const role = s.hidden.roles[pid]
  s.alive = s.alive.filter((id) => id !== pid)
  s.out.push({ pid, role })
  s.runoff = []
  if (role === 'sansmot') s.phase = 'guess'
  else settle(s)
}

function count(s: S) {
  s.tally = {}
  for (const v of Object.values(s.hidden.votes)) s.tally[v] = (s.tally[v] ?? 0) + 1
  const max = Math.max(0, ...Object.values(s.tally))
  const top = max ? Object.keys(s.tally).filter((id) => s.tally[id] === max) : s.runoff.length ? s.runoff : s.alive
  if (top.length === 1 || s.runoff.length || !max) return eject(s, pick(top)) // a second tie is settled at random
  const tally = s.tally
  toVote(s)
  Object.assign(s, { runoff: top, tally })
}

const speaker = (s: S) => s.alive.find((id) => !s.submitted.includes(id))

function said(s: S, pid: PlayerId, clue: string) {
  s.clues.push({ pid, text: clue, turn: s.turn })
  s.submitted.push(pid)
  if (!speaker(s)) toVote(s)
}

const def: GameDef<S> = {
  setup(players, opts, ctx) {
    const s = base(players, roundsOf(opts, 3), 'word') as S
    s.local = !!opts.local
    s.written = !s.local && opts.indices === 'ecrit'
    const intrus = [1, 2, 3].includes(Number(opts.intrus)) ? Number(opts.intrus) : 0
    s.hidden = { deck: deck(s, ctx, pairs, s.rounds), opts: { intrus, sansmot: opts.sansmot !== false }, words: { civil: '', intrus: '' }, roles: {}, votes: {} }
    startRound(s)
    return s
  },
  act(s, a, by) {
    const toClue = () => Object.assign(s, { phase: 'clue', submitted: [] })
    switch (a.t) {
      case 'seen':
        check(s.phase === 'word' && isPlayer(s, by) && !s.submitted.includes(by))
        s.submitted.push(by)
        if (s.submitted.length === s.players.length) toClue()
        return s
      case 'clue': {
        check(s.phase === 'clue' && s.written && speaker(s) === by, 'Ce n’est pas ton tour')
        const clue = text(a.text, 40)
        const [said1, word] = [normalize(clue), normalize(s.private[by].word ?? '')]
        check(!word || !` ${said1} `.includes(` ${word} `), 'Ne dis pas ton mot !')
        check(!said1 || !s.clues.some((c) => normalize(c.text) === said1), 'Cet indice a déjà été donné')
        said(s, by, clue)
        return s
      }
      case 'vote':
        check(s.phase === 'vote' && !s.local && s.alive.includes(by) && !s.submitted.includes(by) && a.vote !== by, 'Vote invalide')
        check((s.runoff.length ? s.runoff : s.alive).includes(a.vote), 'Vote invalide')
        s.hidden.votes[by] = a.vote
        s.submitted.push(by)
        if (s.submitted.length === s.alive.length) count(s)
        return s
      case 'eject':
        check(s.phase === 'vote' && s.local && s.alive.includes(a.pid), 'Vote invalide')
        eject(s, a.pid)
        return s
      case 'guess': {
        check(s.phase === 'guess' && s.out.at(-1)?.pid === by)
        const t = text(a.text, 40)
        const { civil, intrus } = s.hidden.words
        s.guess = { text: t, ok: sameWord(t, civil) && normalize(t) !== normalize(intrus) }
        if (s.guess.ok) finish(s, 'sansmot')
        else settle(s)
        return s
      }
      case 'force':
        if (s.phase === 'word') toClue()
        else if (s.phase === 'clue' && s.written) said(s, speaker(s)!, '…')
        else if (s.phase === 'vote') count(s)
        else if (s.phase === 'guess') settle(s)
        else fail('Action invalide')
        return s
      case 'next':
        if (s.phase === 'clue' && !s.written) toVote(s)
        else if (s.phase === 'out') {
          s.turn++
          s.alive = [...s.alive.slice(1), s.alive[0]] // someone else opens
          toClue()
        } else {
          check(s.phase === 'result')
          if (++s.round >= s.rounds) s.done = true
          else startRound(s)
        }
        return s
    }
    return fail('Action inconnue')
  },
  pending(s) {
    const left = (ids: PlayerId[]) => ids.filter((id) => !s.submitted.includes(id))
    if (s.phase === 'word') return { players: left(s.players.map((p) => p.id)), secret: true }
    if (s.phase === 'clue' && s.written) return { players: [speaker(s)!], secret: false }
    if (s.phase === 'vote' && !s.local) return { players: left(s.alive), secret: true }
    if (s.phase === 'guess') return { players: [s.out.at(-1)!.pid], secret: false }
    return { players: [], secret: false }
  },
}
export default def
