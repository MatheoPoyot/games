import { Router, type Request, type Response } from 'express'
import { randomBytes, randomUUID } from 'node:crypto'
import { clean } from '../shared/engine.ts'
import { META } from '../shared/games/meta.ts'
import { db } from './db.ts'
import { ipKey, limiter } from './limit.ts'

export const packs = Router()

type Body = { kind?: unknown; gameId?: unknown; name?: unknown; items?: unknown; editKey?: unknown }
type Clean = { kind: 'prompts' | 'wheel'; gameId: string; name: string; items: unknown[] }

class Bad extends Error {}
const bad = (m: string): never => {
  throw new Bad(m)
}

/** Trust boundary: everything stored and later sent to other players goes through here. */
export function validate(b: Body): Clean {
  const kind = b.kind === 'wheel' ? 'wheel' : b.kind === 'prompts' ? 'prompts' : bad('Type de pack invalide')
  const gameId = typeof b.gameId === 'string' && Object.hasOwn(META, b.gameId) ? b.gameId : bad('Jeu inconnu')
  if (kind === 'wheel' ? gameId !== 'roue' : !META[gameId].pack) bad('Ce jeu n’accepte pas ce pack')
  const name = clean(b.name, 60) || bad('Donne un nom à ton pack')
  if (!Array.isArray(b.items)) bad('Contenu manquant')
  const raw = b.items as unknown[]
  if (kind === 'prompts') {
    const items = raw.map((x) => clean(x, 200)).filter(Boolean)
    if (items.length < 1 || items.length > 500) bad('Entre 1 et 500 lignes')
    return { kind, gameId, name, items }
  }
  const items = raw.map((x) => {
    const s = (x ?? {}) as { label?: unknown; weight?: unknown }
    const label = clean(s.label, 40) || bad('Case sans texte')
    const weight = Number.isInteger(s.weight) && (s.weight as number) >= 1 && (s.weight as number) <= 10 ? s.weight : 1
    return { label, weight }
  })
  if (items.length < 2 || items.length > 24) bad('Entre 2 et 24 cases')
  return { kind, gameId, name, items }
}

const creates = limiter(30, 3600_000)
// shortcut: hard cap instead of expiring old packs (about 500 MB at worst); raise it or purge by hand if reached
const MAX_PACKS = 5000

const ID = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const newId = () => Array.from(randomBytes(6), (b) => ID[b % ID.length]).join('')

const handle =
  (fn: (req: Request, res: Response) => Promise<unknown>) =>
  async (req: Request, res: Response) => {
    if (!db) return res.status(503).json({ error: 'Base de données non configurée' })
    try {
      await fn(req, res)
    } catch (e) {
      if (e instanceof Bad) return res.status(400).json({ error: e.message })
      console.error('[packs]', e)
      res.status(500).json({ error: 'Erreur serveur' })
    }
  }

packs.post(
  '/',
  handle(async (req, res) => {
    if (creates.hit(ipKey(req.ip ?? ''))) return res.status(429).json({ error: 'Trop de packs créés, réessaie dans une heure' })
    const p = validate(req.body ?? {})
    const { rows } = await db!.query('select count(*)::int as n from packs')
    if (rows[0].n >= MAX_PACKS) return res.status(507).json({ error: 'Le site ne peut plus stocker de nouveaux packs pour le moment' })
    const id = newId()
    const editKey = randomUUID()
    await db!.query('insert into packs (id, edit_key, kind, game_id, name, items) values ($1,$2,$3,$4,$5,$6)', [
      id, editKey, p.kind, p.gameId, p.name, JSON.stringify(p.items),
    ])
    res.status(201).json({ id, editKey })
  }),
)

packs.get(
  '/:id',
  handle(async (req, res) => {
    const { rows } = await db!.query('select id, kind, game_id as "gameId", name, items from packs where id = $1', [
      String(req.params.id).toUpperCase(),
    ])
    rows[0] ? res.json(rows[0]) : res.status(404).json({ error: 'Pack introuvable' })
  }),
)

packs.put(
  '/:id',
  handle(async (req, res) => {
    const p = validate(req.body ?? {})
    const { rowCount } = await db!.query(
      // kind and game cannot change: a "prompts" pack must never end up holding wheel segments
      'update packs set name = $1, items = $2, updated_at = now() where id = $3 and edit_key = $4 and kind = $5 and game_id = $6',
      [p.name, JSON.stringify(p.items), req.params.id, String(req.body?.editKey ?? ''), p.kind, p.gameId],
    )
    rowCount ? res.json({ ok: true }) : res.status(403).json({ error: 'Tu ne peux pas modifier ce pack' })
  }),
)

packs.delete(
  '/:id',
  handle(async (req, res) => {
    const { rowCount } = await db!.query('delete from packs where id = $1 and edit_key = $2', [
      req.params.id, String(req.body?.editKey ?? ''),
    ])
    rowCount ? res.json({ ok: true }) : res.status(403).json({ error: 'Tu ne peux pas supprimer ce pack' })
  }),
)
