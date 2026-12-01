import { hid, redact } from '../shared/engine.ts'
import type { GameRun, Player, PlayerId, RoomView } from '../shared/types.ts'
import { db } from './db.ts'

export type Room = {
  code: string
  hostId: PlayerId
  players: (Player & { connected: boolean; joinedAt?: number })[]
  /** secret token → player id; never sent to clients */
  tokens: Record<string, PlayerId>
  totals: Record<PlayerId, number>
  /** content ids drawn this evening, to avoid repeats */
  used: string[]
  game: GameRun | null
  updatedAt: number
  /** when the host went offline (unset while the host is connected) */
  hostLeftAt?: number
  /** addresses of players the host removed while they were connected */
  banned?: string[]
  /** avatar photos (small data URLs), served by /api/avatar so they are not resent with every state */
  avatars?: Record<PlayerId, string>
  /** snapshot format: a running game saved by another version is dropped at restore */
  v?: number
}

export const rooms = new Map<string, Room>()
export const MAX_ROOMS = 500
const TTL = 24 * 3600_000
const IDLE = 3600_000
/** Bump when the shape of a game state changes. */
export const VERSION = 2
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ'

export function newCode(): string {
  for (;;) {
    const c = Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('')
    if (!rooms.has(c)) return c
  }
}

export function view(r: Room, me: PlayerId): RoomView {
  return {
    code: r.code,
    hostId: r.hostId,
    me,
    players: r.players.map((p) => (r.avatars?.[p.id] ? { ...p, photo: `/api/avatar/${r.code}/${p.id}?v=${hid(r.avatars[p.id])}` } : p)),
    totals: r.totals,
    game: r.game && { ...r.game, state: redact(r.game.state, me) },
  }
}

const timers = new Map<string, NodeJS.Timeout>()
async function write(r: Room) {
  timers.delete(r.code)
  await db?.query(
    'insert into rooms (code, data, updated_at) values ($1, $2, now()) on conflict (code) do update set data = $2, updated_at = now()',
    [r.code, r],
  )
}
/** Debounced snapshot so a restart or redeploy does not kill running games. */
export function save(r: Room) {
  r.updatedAt = Date.now()
  if (!db || timers.has(r.code)) return
  timers.set(r.code, setTimeout(() => write(r).catch((e) => console.error('[db] save', e)), 1000))
}
export async function flushAll() {
  for (const [code, t] of timers) {
    clearTimeout(t)
    const r = rooms.get(code)
    if (r) await write(r).catch((e) => console.error('[db] flush', e))
  }
}

const isObj = (x: unknown): x is Record<string, any> => typeof x === 'object' && x !== null && !Array.isArray(x)
/** A snapshot row back into a room, or null if it is unusable (corrupt row, format from the future). */
export function restore(d: unknown): Room | null {
  if (!isObj(d) || typeof d.code !== 'string' || typeof d.hostId !== 'string' || !Array.isArray(d.used)) return null
  if (!Array.isArray(d.players) || !d.players.every((p) => isObj(p) && typeof p.id === 'string' && typeof p.name === 'string')) return null
  if (!isObj(d.tokens) || !isObj(d.totals) || (d.game !== null && !isObj(d.game?.state))) return null
  const r = d as Room
  if (r.v !== VERSION) r.game = null
  r.v = VERSION
  r.players.forEach((p) => (p.connected = false))
  r.hostLeftAt = Date.now()
  r.updatedAt = Number(r.updatedAt) || Date.now()
  return r
}

export async function loadAll() {
  if (!db) return
  const { rows } = await db.query("select code, data from rooms where updated_at > now() - interval '24 hours'")
  for (const row of rows as { code: string; data: unknown }[]) {
    const r = restore(row.data)
    if (r) rooms.set(r.code, r)
    else console.error(`[db] salle ${row.code} illisible, ignorée`)
  }
  console.log(`[db] ${rooms.size} salle(s) restaurée(s)`)
}

/** Rooms nobody is connected to and where no point was ever scored go after 1 h, the others after 24 h. */
export function cleanup(now = Date.now()) {
  const gone: string[] = []
  for (const [code, r] of rooms) {
    const unused = !r.players.some((p) => p.connected) && !Object.values(r.totals).some(Boolean)
    if (now - r.updatedAt > (unused ? IDLE : TTL)) {
      rooms.delete(code)
      gone.push(code)
    }
  }
  db?.query("delete from rooms where updated_at < now() - interval '24 hours' or code = any($1)", [gone]).catch((e) => console.error('[db] cleanup', e))
}
