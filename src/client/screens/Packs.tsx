import { Copy, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { GAMES, META } from '@shared/games/meta.ts'
import { GameIcon } from '@/components/icons'
import { BottomBar, Screen, Section } from '@/components/kit'
import { TopBar } from '@/components/TopBar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { fetchPack } from '@/lib/session'
import { K, load, store, type SavedPack } from '@/lib/store'
import { cn } from '@/lib/utils'

export async function savePack(p: { id?: string; editKey?: string; kind: 'prompts' | 'wheel'; gameId: string; name: string; items: unknown[] }) {
  const r = await fetch(p.id ? `/api/packs/${p.id}` : '/api/packs', {
    method: p.id ? 'PUT' : 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(p),
  })
  const body = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(body.error ?? 'Enregistrement impossible')
  const saved: SavedPack = { id: p.id ?? body.id, editKey: p.editKey ?? body.editKey, kind: p.kind, gameId: p.gameId, name: p.name }
  store(K.packs, [...load<SavedPack[]>(K.packs, []).filter((x) => x.id !== saved.id), saved])
  return saved
}

type Draft = { id?: string; editKey?: string; gameId: string; name: string; text: string }

function Editor({ draft, onDone }: { draft: Draft; onDone(): void }) {
  const [d, setD] = useState(draft)
  const [busy, setBusy] = useState(false)
  const lines = d.text.split('\n').map((l) => l.trim()).filter(Boolean)
  const meta = META[d.gameId]
  const save = async () => {
    setBusy(true)
    try {
      const p = await savePack({ id: d.id, editKey: d.editKey, kind: 'prompts', gameId: d.gameId, name: d.name.trim(), items: lines })
      toast.success(`Pack enregistré : code ${p.id}`)
      onDone()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Erreur')
    }
    setBusy(false)
  }
  return (
    <Screen>
      <TopBar title={d.id ? 'Modifier le pack' : 'Nouveau pack'} back="/packs" right={<Button variant="ghost" onClick={onDone}>Annuler</Button>} />
      {!d.id && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 font-medium">Pour quel jeu ?</legend>
          <div className="grid grid-cols-2 gap-2">
            {GAMES.filter((g) => g.pack).map((g) => (
              <button
                key={g.id}
                aria-pressed={d.gameId === g.id}
                onClick={() => setD({ ...d, gameId: g.id })}
                className={cn('flex min-h-12 items-center gap-2 rounded-2xl border-2 bg-card px-3 text-left font-semibold', d.gameId === g.id ? 'border-foreground' : 'border-transparent')}
              >
                <GameIcon name={g.icon} className="size-5 shrink-0" />
                <span className="truncate">{g.name}</span>
              </button>
            ))}
          </div>
        </fieldset>
      )}
      <div className="flex flex-col gap-2">
        <Label htmlFor="pk-name" className="text-base">Nom du pack</Label>
        <Input id="pk-name" maxLength={60} value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} className="h-12" placeholder="Ex : Spécial vacances 2026" />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="pk-text" className="text-base">Questions ({lines.length}/500)</Label>
        <p className="text-sm text-muted-foreground">{meta?.pack}</p>
        <Textarea id="pk-text" rows={12} value={d.text} onChange={(e) => setD({ ...d, text: e.target.value })} className="min-h-64 text-base" placeholder="Une ligne = une question" />
      </div>
      <BottomBar>
        <Button size="xl" onClick={save} disabled={busy || !d.name.trim() || !lines.length || lines.length > 500}>
          Enregistrer
        </Button>
      </BottomBar>
    </Screen>
  )
}

export function Packs() {
  const [list, setList] = useState(() => load<SavedPack[]>(K.packs, []))
  const [draft, setDraft] = useState<Draft | null>(null)
  const refresh = () => setList(load<SavedPack[]>(K.packs, []))

  if (draft)
    return (
      <Editor
        draft={draft}
        onDone={() => {
          setDraft(null)
          refresh()
        }}
      />
    )

  const edit = async (p: SavedPack) => {
    try {
      const full = await fetchPack(p.id)
      setDraft({ id: p.id, editKey: p.editKey, gameId: p.gameId, name: full.name, text: full.items.join('\n') })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Erreur')
    }
  }
  const remove = async (p: SavedPack) => {
    if (!confirm(`Supprimer « ${p.name} » ?`)) return
    if (p.editKey) await fetch(`/api/packs/${p.id}`, { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ editKey: p.editKey }) }).catch(() => {})
    store(K.packs, list.filter((x) => x.id !== p.id))
    refresh()
  }

  return (
    <Screen>
      <TopBar title="Mes questions perso" back="/profil" />
      <p className="text-muted-foreground">
        Crée tes propres questions et partage le code avec tes potes. Ils pourront l’ajouter depuis les options du jeu.
      </p>
      <Section title="Mes packs">
        {!list.length && <p className="rounded-2xl bg-muted/50 p-4 text-center text-muted-foreground">Aucun pack pour l’instant.</p>}
        <ul className="flex flex-col gap-2">
          {list.map((p) => (
            <li key={p.id} className="flex items-center gap-3 rounded-2xl bg-card p-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl" style={{ background: META[p.gameId]?.color, color: '#0F0F23' }}>
                <GameIcon name={META[p.gameId]?.icon ?? ''} className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{p.name}</span>
                <span className="block text-sm text-muted-foreground">
                  {META[p.gameId]?.name} · code <b className="tracking-wider text-foreground">{p.id}</b>
                </span>
              </span>
              <Button variant="ghost" size="icon" aria-label="Copier le code" onClick={() => navigator.clipboard?.writeText(p.id).then(() => toast.success('Code copié'))}>
                <Copy />
              </Button>
              {p.editKey && p.kind === 'prompts' && (
                <Button variant="ghost" size="icon" aria-label="Modifier" onClick={() => edit(p)}>
                  <Pencil />
                </Button>
              )}
              <Button variant="ghost" size="icon" aria-label="Supprimer" onClick={() => remove(p)}>
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      </Section>
      <BottomBar>
        <Button size="xl" onClick={() => setDraft({ gameId: 'telepathie', name: '', text: '' })}>
          <Plus /> Nouveau pack
        </Button>
      </BottomBar>
    </Screen>
  )
}
