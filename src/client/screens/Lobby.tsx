import { Info, Package, Play } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { defaultOpts, type GameMeta } from '@shared/games/meta.ts'
import { GameArt } from '@/components/GameArt'
import { Section } from '@/components/kit'
import { Button } from '@/components/ui/button'
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/ui/drawer'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { fetchPack, type Session } from '@/lib/session'
import { K, load, store, type SavedPack } from '@/lib/store'
import { toast } from 'sonner'
import { Ranking } from './GameShell'

function Options({ meta, opts, set }: { meta: GameMeta; opts: Record<string, any>; set(k: string, v: unknown): void }) {
  return (
    <div className="flex flex-col gap-5">
      {meta.options.map((o) => (
        <div key={o.key} className="flex flex-col gap-2">
          {o.type === 'toggle' ? (
            <div className="flex items-center justify-between gap-4">
              <Label htmlFor={`opt-${o.key}`} className="flex flex-col items-start gap-0.5 text-base">
                {o.label}
                {o.hint && <span className="text-sm font-normal text-muted-foreground">{o.hint}</span>}
              </Label>
              <Switch id={`opt-${o.key}`} checked={!!opts[o.key]} onCheckedChange={(v) => set(o.key, v)} />
            </div>
          ) : (
            <>
              <Label className="text-base">{o.label}</Label>
              {o.type === 'choice' ? (
                <ToggleGroup
                  type="single"
                  variant="outline"
                  className="w-full flex-wrap"
                  value={String(opts[o.key])}
                  onValueChange={(v) => v && set(o.key, typeof o.default === 'number' ? Number(v) : v)}
                >
                  {o.choices.map((c) => (
                    <ToggleGroupItem key={c.value} value={String(c.value)} className="h-12 min-w-12 flex-1 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">
                      {c.label}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              ) : (
                <ToggleGroup
                  type="multiple"
                  spacing={2}
                  className="flex flex-wrap justify-start"
                  value={opts[o.key] ?? []}
                  onValueChange={(v: string[]) => v.length && set(o.key, v)}
                >
                  {o.choices.map((c) => (
                    <ToggleGroupItem
                      key={c.value}
                      value={c.value}
                      className="h-11 flex-none rounded-full border px-4 bg-card data-[state=on]:border-primary"
                    >
                      {c.label}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              )}
            </>
          )}
        </div>
      ))}
    </div>
  )
}

function PackPicker({ meta, packId, setPackId, only, setOnly }: { meta: GameMeta; packId: string; setPackId(v: string): void; only: boolean; setOnly(v: boolean): void }) {
  const [list, setList] = useState(() => load<SavedPack[]>(K.packs, []).filter((p) => p.gameId === meta.id && p.kind === 'prompts'))
  const [code, setCode] = useState('')
  const add = async () => {
    try {
      const p = await fetchPack(code.trim())
      if (p.gameId !== meta.id || p.kind !== 'prompts') throw new Error('Ce pack est pour un autre jeu')
      const all = load<SavedPack[]>(K.packs, []).filter((x) => x.id !== p.id)
      store(K.packs, [...all, { id: p.id, name: p.name, gameId: p.gameId, kind: p.kind }])
      setList((l) => [...l.filter((x) => x.id !== p.id), { id: p.id, name: p.name, gameId: p.gameId, kind: p.kind }])
      setPackId(p.id)
      setCode('')
      toast.success(`Pack « ${p.name} » ajouté`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Pack introuvable')
    }
  }
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-muted/50 p-4">
      <p className="flex items-center gap-2 font-semibold">
        <Package className="size-4" aria-hidden /> Tes questions perso
      </p>
      <ToggleGroup type="single" spacing={2} className="flex flex-wrap justify-start" value={packId} onValueChange={(v) => setPackId(v)}>
        <ToggleGroupItem value="" className="h-11 flex-none rounded-full border px-4 bg-card data-[state=on]:border-primary">
          Aucun
        </ToggleGroupItem>
        {list.map((p) => (
          <ToggleGroupItem key={p.id} value={p.id} className="h-11 flex-none rounded-full border px-4 bg-card data-[state=on]:border-primary">
            {p.name}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {packId && (
        <div className="flex items-center justify-between gap-4">
          <Label htmlFor="only" className="text-base">Uniquement mes questions</Label>
          <Switch id="only" checked={only} onCheckedChange={setOnly} />
        </div>
      )}
      <div className="flex gap-2">
        <Input aria-label="Code d’un pack" placeholder="Code d’un pack" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} className="h-11 uppercase placeholder:normal-case" maxLength={6} />
        <Button variant="secondary" size="lg" className="h-11" onClick={add} disabled={code.trim().length < 6}>
          Ajouter
        </Button>
      </div>
      <Link to="/packs" className="inline-flex min-h-11 items-center self-start text-sm text-primary underline-offset-4 hover:underline">
        Créer ou modifier mes packs
      </Link>
    </div>
  )
}

export function GameDrawer({ meta, onClose, session, count }: { meta: GameMeta; onClose(): void; session: Session; count: number }) {
  const [opts, setOpts] = useState(() => ({ ...defaultOpts(meta.id), ...load<Record<string, any>>(`games:opts:${meta.id}`, {}) }))
  const [packId, setPackId] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k: string, v: unknown) => setOpts((o) => ({ ...o, [k]: v }))
  const enough = count >= meta.min
  const launch = async () => {
    setBusy(true)
    store(`games:opts:${meta.id}`, opts)
    const ok = await session.start(meta.id, opts, packId || undefined)
    setBusy(false)
    if (ok) onClose()
  }
  return (
    <Drawer open onOpenChange={(o) => !o && onClose()}>
      <DrawerContent className="max-h-[92dvh]">
        <div className="mx-auto flex w-full max-w-md flex-col gap-5 overflow-y-auto px-4 pb-[max(env(safe-area-inset-bottom),1.5rem)]">
          <DrawerHeader className="flex-row items-center gap-3 px-0 text-left">
            <span className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl p-1" style={{ background: meta.color, color: '#0F0F23' }}>
              <GameArt meta={meta} className="size-full object-contain" iconClass="size-7" />
            </span>
            <div>
              <DrawerTitle className="text-2xl font-black">{meta.name}</DrawerTitle>
              <DrawerDescription>{meta.tagline}</DrawerDescription>
            </div>
          </DrawerHeader>
          <section className="rounded-2xl bg-muted/50 p-4">
            <h3 className="mb-2 flex items-center gap-2 font-semibold">
              <Info className="size-4" aria-hidden /> Comment jouer
            </h3>
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
              {meta.rules.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </section>
          {session.isHost ? (
            <>
              <Options meta={meta} opts={opts} set={set} />
              {meta.pack && (
                <PackPicker meta={meta} packId={packId} setPackId={setPackId} only={!!opts.customOnly} setOnly={(v) => set('customOnly', v)} />
              )}
              <Button size="xl" onClick={launch} disabled={!enough || busy}>
                <Play /> {enough ? 'Lancer la partie' : `Il faut ${meta.min} joueurs minimum`}
              </Button>
            </>
          ) : (
            <p className="text-center text-muted-foreground">Seul l’hôte peut lancer une partie.</p>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  )
}

export function Totals({ session, onReset }: { session: Session; onReset?(): void }) {
  const any = Object.values(session.totals).some((n) => n > 0)
  if (!any) return null
  return (
    <Section
      title="Classement de la soirée"
      action={
        onReset && (
          <Button variant="ghost" size="sm" onClick={() => confirm('Remettre le classement à zéro ?') && onReset()}>
            Remettre à zéro
          </Button>
        )
      }
    >
      <Ranking scores={session.totals} players={session.players} me={session.me} />
    </Section>
  )
}
