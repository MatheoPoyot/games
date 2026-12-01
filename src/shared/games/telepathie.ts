import { base, check, deck, fail, int, isPlayer, normalize, prompts, roundsOf, text } from '../engine.ts'
import type { BaseState, GameDef, PlayerId } from '../types.ts'
import content from '../content/telepathie.ts'

export type Group = { label: string; members: PlayerId[] }
export type S = BaseState & {
  phase: 'answer' | 'reveal'
  prompt: string
  submitted: PlayerId[]
  groups: Group[]
  hidden: { deck: string[]; answers: Record<PlayerId, string> }
}

/** +1 per other player in your group. */
export const gains = (groups: Group[]) =>
  Object.fromEntries(groups.flatMap((g) => g.members.map((m) => [m, g.members.length - 1])))

function reveal(s: S) {
  const byKey = new Map<string, Group>()
  for (const [pid, raw] of Object.entries(s.hidden.answers)) {
    const k = normalize(raw) || raw.toLowerCase()
    const g = byKey.get(k) ?? { label: raw, members: [] }
    g.members.push(pid)
    byKey.set(k, g)
  }
  s.groups = [...byKey.values()].sort((a, b) => b.members.length - a.members.length)
  s.phase = 'reveal'
}

const def: GameDef<S> = {
  setup(players, opts, ctx) {
    const s = base(players, roundsOf(opts), 'answer') as S
    s.hidden = { deck: deck(s, ctx, prompts(ctx, content, !!opts.spicy), s.rounds), answers: {} }
    s.prompt = s.hidden.deck[0]
    s.submitted = []
    s.groups = []
    return s
  },
  act(s, a, by) {
    switch (a.t) {
      case 'answer':
        check(s.phase === 'answer' && isPlayer(s, by) && !s.submitted.includes(by))
        s.hidden.answers[by] = text(a.text, 40)
        s.submitted.push(by)
        if (s.submitted.length === s.players.length) reveal(s)
        return s
      case 'force':
        check(s.phase === 'answer')
        reveal(s)
        return s
      case 'merge': {
        // "C'est pareil" : group b joins group a
        check(s.phase === 'reveal' && isPlayer(s, by) && s.groups.length > 1)
        const [i, j] = [int(a.a, 0, s.groups.length - 1), int(a.b, 0, s.groups.length - 1)]
        check(i !== j)
        s.groups[i].members.push(...s.groups[j].members)
        s.groups.splice(j, 1)
        return s
      }
      case 'next':
        check(s.phase === 'reveal')
        for (const [pid, g] of Object.entries(gains(s.groups))) s.scores[pid] += g
        s.round++
        if (s.round >= s.rounds) s.done = true
        else Object.assign(s, { phase: 'answer', prompt: s.hidden.deck[s.round], submitted: [], groups: [] })
        s.hidden.answers = {}
        return s
    }
    return fail('Action inconnue')
  },
  pending(s) {
    return s.phase === 'answer'
      ? { players: s.players.map((p) => p.id).filter((id) => !s.submitted.includes(id)), secret: true }
      : { players: [], secret: false }
  },
}
export default def
