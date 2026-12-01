import type { Action, BaseState, Ctx, GameDef, Player, PlayerId } from './types.ts'

export class GameError extends Error {}
export const fail = (msg: string): never => {
  throw new GameError(msg)
}
export const check = (ok: unknown, msg = 'Action invalide'): void => {
  if (!ok) fail(msg)
}

/** Short stable id for a content line. */
export function hid(s: string): string {
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0
  return (h >>> 0).toString(36)
}

export function shuffle<T>(a: readonly T[]): T[] {
  const r = a.slice()
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[r[i], r[j]] = [r[j], r[i]]
  }
  return r
}

export const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)]

/** n items, never-seen ones first; refills with seen ones once the pool is exhausted. */
export function draw<T>(pool: readonly T[], n: number, used: Set<string>, key: (t: T) => string): T[] {
  const fresh = shuffle(pool.filter((t) => !used.has(key(t))))
  const seen = shuffle(pool.filter((t) => used.has(key(t))))
  const out = [...fresh, ...seen].slice(0, n)
  while (out.length < n && pool.length) out.push(pick(pool))
  return out
}

/** Base prompts (+ spicy ones if enabled) mixed with the custom pack. */
export function prompts(ctx: Ctx, base: { soft: string[]; spicy?: string[] }, spicy: boolean): string[] {
  const own = ctx.custom.filter(Boolean)
  if (ctx.customOnly && own.length) return own
  return [...base.soft, ...(spicy ? (base.spicy ?? []) : []), ...own]
}

/** Draws `n` prompt lines and records them as used. */
export function deck(state: BaseState, ctx: Ctx, lines: string[], n: number): string[] {
  const d = draw(lines, n, ctx.used, hid)
  state.used = [...(state.used ?? []), ...d.map(hid)]
  return d
}

const VOWEL = /^[aeiouyhàâäéèêëîïôöùûü]/i
/** Replaces {joueur} with a name, with French elision ("de Alice" → "d'Alice"). */
export function fill(tpl: string, name: string): string {
  return tpl
    .replace(/\b(de|que) \{joueur\}/gi, (m, w: string) => (VOWEL.test(name) ? `${w.slice(0, -1)}’${name}` : `${w} ${name}`))
    .replaceAll('{joueur}', () => name) // a function, so "$&" in a name stays literal
}

/** Lowercase, no accents, no articles, no trailing plural: "Les Bananes" → "banane". */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\b(le|la|les|l|un|une|des|du|de|d)\b/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (w.length > 3 ? w.replace(/(s|x)$/, '') : w))
    .join(' ')
}

export const zeroScores = (players: Player[]) => Object.fromEntries(players.map((p) => [p.id, 0]))

export function base(players: Player[], rounds: number, phase: string): BaseState {
  return { phase, round: 0, rounds, players, scores: zeroScores(players), step: 0 }
}

export const isPlayer = (s: BaseState, id: unknown): id is PlayerId => s.players.some((p) => p.id === id)
export const others = (s: BaseState, id: PlayerId) => s.players.filter((p) => p.id !== id).map((p) => p.id)
export const nameOf = (s: BaseState, id: PlayerId) => s.players.find((p) => p.id === id)?.name ?? '?'

/** Player-typed text: no control chars, no half emoji (Postgres JSONB rejects both), at most `max` characters. */
export function clean(x: unknown, max: number): string {
  if (typeof x !== 'string') return ''
  const chars = [...x.replace(/[\u0000-\u001f\u007f]/g, ' ').trim()].filter((c) => c.length > 1 || c < '\ud800' || c > '\udfff')
  return chars.slice(0, max).join('').trim()
}

export function text(x: unknown, max = 60): string {
  check(typeof x === 'string', 'Texte attendu')
  const t = clean(x, max)
  check(t.length > 0, 'Réponse vide')
  return t
}

export function int(x: unknown, min: number, max: number): number {
  check(Number.isInteger(x) && (x as number) >= min && (x as number) <= max, 'Nombre invalide')
  return x as number
}

/** Rounds option shared by most games. */
export const roundsOf = (opts: Record<string, any>, def = 8) => {
  const r = Number(opts.rounds)
  return Number.isInteger(r) && r >= 1 && r <= 50 ? r : def
}

/** Applies an action on a clone; rejects stale "next"/"force" taps (two phones pressing at once). */
export function apply<S extends BaseState>(def: GameDef<S>, state: S, action: Action, by: PlayerId): S {
  check(action && typeof action.t === 'string', 'Action invalide')
  check(!state.done, 'Partie terminée')
  if (action.t === 'next' || action.t === 'force') check(action.step === state.step, 'Déjà fait')
  const next = def.act(structuredClone(state), action, by)
  next.step = (state.step ?? 0) + 1
  return next
}

/** What one player is allowed to see. */
export function redact<S extends BaseState>(s: S, pid: PlayerId | null): S {
  // `used` holds hashes of the secret lines of every round: clients never need it
  const { hidden: _h, used: _u, private: priv, sub, ...rest } = s
  const out = rest as S
  if (priv && pid && priv[pid] !== undefined) out.private = { [pid]: priv[pid] }
  if (sub) out.sub = redact(sub, pid)
  return out
}

/** Rotating "target" player of a round. */
export const turnOf = (s: BaseState & { order?: PlayerId[] }, round = s.round) => {
  const order = s.order ?? s.players.map((p) => p.id)
  return order[round % order.length]
}
