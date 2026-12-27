import express, { type NextFunction, type Request, type Response } from 'express'
import { randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import path from 'node:path'
import { Server, type Socket } from 'socket.io'
import { apply, clean, fail, GameError } from '../shared/engine.ts'
import { loadGame } from '../shared/games/index.ts'
import { GAMES, META, type GameMeta } from '../shared/games/meta.ts'
import { cleanSegments } from '../shared/games/roue.ts'
import type { Action, BaseState, GameDef } from '../shared/types.ts'
import { db, initDb } from './db.ts'
import { clientIp, limiter } from './limit.ts'
import { packs } from './packs.ts'
import { cleanup, flushAll, loadAll, MAX_ROOMS, newCode, rooms, save, VERSION, view, type Room } from './rooms.ts'

/** How long an offline host keeps the role before another player may take it. */
const HOST_GRACE = Number(process.env.HOST_GRACE_MS ?? 45_000)
const CSP =
  // wasm + blob: the 3D cards' decoder (Loup-Garou)
  "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; " +
  "img-src 'self' data: blob:; connect-src 'self' blob: ws: wss:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"

const app = express()
app.set('trust proxy', 1)
app.disable('x-powered-by')
app.use((_req, res, next) => {
  res.set({ 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin' })
  next()
})
app.use(express.json({ limit: '100kb' }))
app.use('/api/packs', packs)
app.get('/api/avatar/:code/:pid', (req, res) => {
  const photo = rooms.get(String(req.params.code))?.avatars?.[String(req.params.pid)]
  if (!photo) return res.status(404).end()
  const [, mime, b64] = photo.match(/^data:(image\/[a-z]+);base64,(.*)$/)!
  res.set('Cache-Control', 'public, max-age=31536000, immutable').type(mime).send(Buffer.from(b64, 'base64')) // URL is versioned
})

const dist = path.resolve(import.meta.dirname, '../../dist')
// Hashed files never change. A missing one is a 404, not the page: an old tab must notice it is out of date.
app.use('/assets', express.static(path.join(dist, 'assets'), { maxAge: '1y', immutable: true }), (_req, res) => void res.status(404).end())
app.use(express.static(dist, { maxAge: '1h', index: false }))
// The page itself is always revalidated, so nobody keeps running the version before a deploy.
app.get('/{*any}', (_req, res) => res.set('Cache-Control', 'no-cache').sendFile(path.join(dist, 'index.html'), { cacheControl: false }))
// Malformed or oversized requests: a short JSON answer, never a stack trace.
app.use((err: { status?: number }, _req: Request, res: Response, _next: NextFunction) => {
  const status = Number.isInteger(err?.status) ? err.status! : 500
  if (status >= 500) console.error('[http]', err)
  res.status(status).json({ error: status >= 500 ? 'Erreur serveur' : 'Requête invalide' })
})

export const http = createServer(app)
const io = new Server(http, { maxHttpBufferSize: 64_000 })

type Ack = (r: Record<string, unknown>) => void
type Data = { code?: string; pid?: string }

/** Applies a new state: pending, evening totals when the game ends, delayed trigger, broadcast. */
function commit(r: Room, def: GameDef, state: BaseState) {
  r.game!.state = state
  r.game!.pending = def.pending(state)
  if (state.done) {
    for (const [id, pts] of Object.entries<number>(state.scores)) r.totals[id] = (r.totals[id] ?? 0) + pts
    r.used = [...new Set([...r.used, ...(state.used ?? [])])].slice(-5000)
  }
  arm(r, def)
  broadcast(r)
}

// Games with a secret deadline (La Bombe): the server fires it, even if nobody touches their phone.
const alarms = new Map<string, NodeJS.Timeout>()
function arm(r: Room, def?: GameDef) {
  clearTimeout(alarms.get(r.code))
  alarms.delete(r.code)
  const game = r.game
  const at = game && def?.alarm?.(game.state)
  if (!at) return
  alarms.set(
    r.code,
    setTimeout(() => {
      alarms.delete(r.code)
      if (r.game !== game) return
      try {
        commit(r, def!, apply(def!, game!.state, { t: 'timeout' }, ''))
      } catch (e) {
        if (!(e instanceof GameError)) console.error('[alarm]', e)
      }
    }, Math.max(0, at - Date.now())).unref(),
  )
}

function broadcast(r: Room) {
  save(r)
  for (const id of io.sockets.adapter.rooms.get(r.code) ?? []) {
    const s = io.sockets.sockets.get(id)
    const pid = (s?.data as Data | undefined)?.pid
    if (s && pid) s.emit('room', view(r, pid))
  }
}

const name = (x: unknown) => clean(x, 20)
const ipOf = (s: Socket) => clientIp(s.handshake.headers['x-forwarded-for'], s.handshake.address)
const creates = limiter(20, 3600_000) // rooms per address and per hour
const misses = limiter(30, 600_000) // wrong room codes per address and per 10 min…
const socketMisses = limiter(10, 60_000) // …and per socket and per minute
const pidOf = (id: string) => (io.sockets.sockets.get(id)?.data as Data | undefined)?.pid

/** Only the options the game declares, as bounded primitives: they are stored and sent to every player. */
function cleanOpts(meta: GameMeta, o: unknown) {
  const src = typeof o === 'object' && o ? (o as Record<string, unknown>) : {}
  const out: Record<string, any> = {}
  for (const k of [...meta.options.map((x) => x.key), 'customOnly']) {
    const v = src[k]
    if (typeof v === 'number' || typeof v === 'boolean') out[k] = v
    else if (typeof v === 'string') out[k] = v.slice(0, 40)
    else if (Array.isArray(v)) out[k] = v.filter((x) => typeof x === 'string').slice(0, 20).map((x) => x.slice(0, 40))
  }
  if (meta.id === 'roue') Object.assign(out, { title: clean(src.title, 60) || undefined, segments: cleanSegments(src.segments) ?? undefined })
  return out
}
/** Trust boundary: an avatar is a small base64 image the phone already resized (about 10 KB). */
export const photoOf = (x: unknown) =>
  typeof x === 'string' && x.length <= 40_000 && /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(x) ? x : undefined
const color = (x: unknown) => (Number.isInteger(x) && (x as number) >= 0 && (x as number) < 12 ? (x as number) : 0)

function addPlayer(r: Room, n: unknown, c: unknown, ph?: unknown) {
  const nm = name(n)
  if (!nm) throw new GameError('Choisis un prénom')
  if (r.players.length >= 31) throw new GameError('Salle pleine') // 30 werewolf players + the narrator
  if (r.players.some((p) => p.name.toLowerCase() === nm.toLowerCase())) throw new GameError('Ce prénom est déjà pris')
  const id = randomUUID().slice(0, 8)
  const token = randomUUID()
  r.players.push({ id, name: nm, color: color(c), connected: true, joinedAt: Date.now() })
  r.tokens[token] = id
  r.totals[id] ??= 0
  const photo = photoOf(ph)
  if (photo) r.avatars = { ...r.avatars, [id]: photo }
  return { id, token }
}

/** Wraps a handler: errors go back to the caller instead of crashing the server. */
const on = (s: Socket, ev: string, fn: (p: any, s: Socket) => Promise<unknown> | unknown) =>
  s.on(ev, async (p: unknown, ack?: Ack) => {
    if (typeof p === 'function') [p, ack] = [undefined, p as Ack] // emit(ev, ack) without payload
    const reply = typeof ack === 'function' ? ack : () => {}
    try {
      reply({ ok: true, ...((await fn(p ?? {}, s)) as object) })
    } catch (e) {
      if (!(e instanceof GameError)) console.error(`[${ev}]`, e)
      reply({ error: e instanceof GameError ? e.message : 'Erreur serveur' })
    }
  })

function current(s: Socket) {
  const { code, pid } = s.data as Data
  const r = code ? rooms.get(code) : undefined
  if (!r || !pid || !r.players.some((p) => p.id === pid)) throw new GameError('Tu n’es plus dans cette salle')
  return { r, pid }
}
function host(s: Socket) {
  const c = current(s)
  if (c.r.hostId !== c.pid) throw new GameError('Réservé à l’hôte')
  return c
}

/** The socket stops standing for its player: it disconnected, or it is moving to another room or player. */
function unbind(s: Socket) {
  const { code, pid } = s.data as Data
  s.data = {}
  const r = code ? rooms.get(code) : undefined
  const p = r?.players.find((pl) => pl.id === pid)
  if (!r || !p) return
  s.leave(r.code)
  const still = [...(io.sockets.adapter.rooms.get(r.code) ?? [])].some((id) => id !== s.id && pidOf(id) === pid)
  if (still) return
  p.connected = false
  if (pid === r.hostId) r.hostLeftAt = Date.now()
  broadcast(r)
}

function bind(s: Socket, r: Room, pid: string) {
  const d = s.data as Data
  if (d.code !== r.code || d.pid !== pid) unbind(s)
  s.data = { code: r.code, pid } satisfies Data
  s.join(r.code)
  r.players.find((p) => p.id === pid)!.connected = true
  if (pid === r.hostId) r.hostLeftAt = undefined
  broadcast(r)
}

io.on('connection', (s) => {
  // No human sends 40 events a second: cut the socket instead of cloning and broadcasting states in a loop.
  let since = 0
  let count = 0
  s.use((_ev, next) => {
    if (Date.now() - since > 1000) [since, count] = [Date.now(), 0]
    if (++count > 40) return void s.disconnect(true)
    next()
  })

  on(s, 'create', (p) => {
    if (rooms.size >= MAX_ROOMS) throw new GameError('Trop de salles ouvertes, réessaie plus tard')
    if (creates.hit(ipOf(s))) throw new GameError('Trop de salles créées depuis cette connexion, réessaie dans une heure')
    const r: Room = { code: newCode(), hostId: '', players: [], tokens: {}, totals: {}, used: [], game: null, updatedAt: Date.now(), v: VERSION }
    const { id, token } = addPlayer(r, p.name, p.color, p.photo)
    r.hostId = id
    rooms.set(r.code, r)
    bind(s, r, id)
    return { code: r.code, token }
  })

  on(s, 'join', (p) => {
    const r = rooms.get(String(p.code ?? '').toUpperCase())
    const known = r && typeof p.token === 'string' ? r.tokens[p.token] : undefined
    if (r && known && r.players.some((pl) => pl.id === known)) {
      bind(s, r, known)
      return { token: p.token }
    }
    // This socket already plays in the room (its storage is blocked, so the client has no token to show).
    const d = s.data as Data
    if (r && d.code === r.code && r.players.some((pl) => pl.id === d.pid)) {
      bind(s, r, d.pid!)
      return {}
    }
    // 4-letter codes can be guessed: wrong codes are counted, per address and per socket.
    const ip = ipOf(s)
    if (misses.over(ip) || socketMisses.over(s.id)) throw new GameError('Trop d’essais, réessaie dans quelques minutes')
    if (!r) {
      misses.hit(ip)
      socketMisses.hit(s.id)
      throw new GameError('Salle introuvable')
    }
    if (r.banned?.includes(ip)) throw new GameError('L’hôte t’a retiré de cette salle')
    if (!p.name) return { needName: true }
    const { id, token } = addPlayer(r, p.name, p.color, p.photo)
    bind(s, r, id)
    return { token }
  })

  on(s, 'start', async (p) => {
    const { r } = host(s)
    const meta = typeof p.gameId === 'string' && Object.hasOwn(META, p.gameId) ? META[p.gameId] : fail('Jeu inconnu')
    const players = r.players.filter((pl) => pl.connected).map(({ id, name, color }) => ({ id, name, color }))
    if (players.length < meta.min) throw new GameError(`Il faut au moins ${meta.min} joueurs connectés`)
    let custom: string[] = []
    if (typeof p.packId === 'string' && db) {
      const { rows } = await db.query("select items from packs where id = $1 and kind = 'prompts'", [p.packId])
      custom = rows[0]?.items ?? []
    }
    const opts = cleanOpts(meta, p.opts)
    const def = await loadGame(meta.id)
    const state = def.setup(players, opts, { used: new Set(r.used), custom, customOnly: !!opts.customOnly })
    r.game = { id: meta.id, opts, packId: typeof p.packId === 'string' ? p.packId : undefined, state, pending: def.pending(state) }
    commit(r, def, state)
  })

  on(s, 'act', async (a: Action) => {
    const { r, pid } = current(s)
    if (!r.game) throw new GameError('Pas de partie en cours')
    if ((a.t === 'next' || a.t === 'force') && pid !== r.hostId) throw new GameError('Réservé à l’hôte')
    if (a.t === 'timeout') throw new GameError('Action invalide') // only the server's alarm sends it
    const game = r.game
    const def = await loadGame(game.id)
    if (r.game !== game) throw new GameError('La partie vient de changer') // a start/abort slipped in during the await
    commit(r, def, apply(def, r.game.state, a, pid))
  })

  on(s, 'abort', () => {
    const { r } = host(s)
    r.game = null
    arm(r)
    broadcast(r)
  })

  on(s, 'kick', (p) => {
    const { r, pid } = host(s)
    if (p.pid === pid) throw new GameError('Tu ne peux pas t’exclure toi-même')
    r.players = r.players.filter((pl) => pl.id !== p.pid)
    for (const [t, id] of Object.entries(r.tokens)) if (id === p.pid) delete r.tokens[t]
    if (r.avatars) delete r.avatars[p.pid]
    for (const id of io.sockets.adapter.rooms.get(r.code) ?? []) {
      const so = io.sockets.sockets.get(id)
      if (!so || pidOf(id) !== p.pid) continue
      // Removed while connected: this address may not come back under another name. Never the host's own
      // address (friends on the same Wi-Fi), and a player who is already gone is only cleaned up, not banned.
      const ip = ipOf(so)
      if (ip !== ipOf(s) && !r.banned?.includes(ip)) r.banned = [...(r.banned ?? []), ip].slice(-50)
      so.emit('kicked')
      so.leave(r.code)
      so.data = {}
    }
    broadcast(r)
  })

  on(s, 'leave', () => {
    const { r, pid } = current(s)
    r.players = r.players.filter((pl) => pl.id !== pid)
    for (const [t, id] of Object.entries(r.tokens)) if (id === pid) delete r.tokens[t]
    if (r.avatars) delete r.avatars[pid]
    if (r.hostId === pid && r.players[0]) {
      const heir = r.players.find((pl) => pl.connected) ?? r.players[0]
      r.hostId = heir.id
      r.hostLeftAt = heir.connected ? undefined : Date.now()
    }
    s.leave(r.code)
    s.data = {}
    broadcast(r)
  })

  on(s, 'photo', (p) => {
    const { r, pid } = current(s)
    const photo = p.photo === null ? undefined : (photoOf(p.photo) ?? fail('Photo invalide'))
    const { [pid]: _old, ...rest } = r.avatars ?? {}
    r.avatars = photo ? { ...rest, [pid]: photo } : rest
    broadcast(r)
  })

  on(s, 'claimHost', () => {
    const { r, pid } = current(s)
    const host = r.players.find((p) => p.id === r.hostId)
    if (host?.connected) throw new GameError('L’hôte est toujours là')
    if (host) {
      // A stranger who guessed the code must not grab the room the second the host's phone locks.
      const left = r.hostLeftAt ?? 0
      const me = r.players.find((p) => p.id === pid)!
      if ((me.joinedAt ?? 0) > left) throw new GameError('Seuls les joueurs arrivés avant le départ de l’hôte peuvent le remplacer')
      if (Date.now() - left < HOST_GRACE) throw new GameError('Laisse encore quelques secondes à l’hôte pour revenir')
    }
    r.hostId = pid
    r.hostLeftAt = undefined
    broadcast(r)
  })

  s.on('disconnect', () => unbind(s))
})

export async function start(port = Number(process.env.PORT ?? 3000)) {
  await initDb()
  // Now rather than on first use: a deploy may replace the files while this process still runs.
  await Promise.all(GAMES.map((g) => loadGame(g.id)))
  await loadAll()
  for (const r of rooms.values()) if (r.game) arm(r, await loadGame(r.game.id).catch(() => undefined))
  setInterval(cleanup, 600_000).unref()
  await new Promise<void>((ok) => http.listen(port, process.env.HOST, ok)) // HOST=127.0.0.1 behind a reverse proxy
  console.log(`Games → http://localhost:${port}`)
}

async function shutdown() {
  await flushAll()
  process.exit(0)
}

if (import.meta.main) {
  process.on('SIGTERM', shutdown)
  process.on('SIGINT', shutdown)
  await start()
}
