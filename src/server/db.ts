import pg from 'pg'

export const db = process.env.DATABASE_URL ? new pg.Pool({ connectionString: process.env.DATABASE_URL }) : null

// Without a listener, a dropped idle connection (Postgres restart) would crash the whole server.
db?.on('error', (e) => console.error('[db]', e.message))

export async function initDb() {
  if (!db) return console.warn('[db] DATABASE_URL absent : salles en mémoire seule, packs perso désactivés')
  await db.query(`
    create table if not exists rooms (
      code text primary key,
      data jsonb not null,
      updated_at timestamptz not null default now()
    );
    create table if not exists packs (
      id text primary key,
      edit_key text not null,
      kind text not null,
      game_id text not null,
      name text not null,
      items jsonb not null,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    );`)
}
