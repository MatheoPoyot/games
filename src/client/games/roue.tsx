import { Minus, Pencil, Plus, Save, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { GAMES } from '@shared/games/meta.ts'
import type { S, Segment } from '@shared/games/roue.ts'
import { BottomBar } from '@/components/kit'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { COLORS, INK } from '@/lib/colors'
import { buzz } from '@/lib/device'
import { fetchPack } from '@/lib/session'
import { K, load, store, type SavedPack } from '@/lib/store'
import { savePack } from '@/screens/Packs'
import type { GameProps } from './types'

const seg = (label: string, weight = 1): Segment => ({ label, weight })

function presets(names: string[]): { name: string; title: string; segments: Segment[] }[] {
  return [
    { name: 'Joueurs', title: 'Qui commence ?', segments: names.map((n) => seg(n)) },
    { name: 'Oui / Non', title: 'Oui ou non ?', segments: [seg('Oui'), seg('Non')] },
    { name: 'Dé', title: 'Lancer de dé', segments: [1, 2, 3, 4, 5, 6].map((n) => seg(String(n))) },
    { name: 'Pile ou face', title: 'Pile ou face', segments: [seg('Pile'), seg('Face')] },
    { name: 'Prochain jeu', title: 'On joue à quoi ?', segments: GAMES.filter((g) => g.id !== 'roue' && g.id !== 'marathon').map((g) => seg(g.name)) },
    { name: 'De 1 à 10', title: 'Un nombre', segments: Array.from({ length: 10 }, (_, i) => seg(String(i + 1))) },
  ]
}

function Wheel({ segments, result, spinId }: { segments: Segment[]; result: number | null; spinId: number }) {
  const [rot, setRot] = useState(0)
  const first = useRef(true)
  const total = segments.reduce((a, s) => a + s.weight, 0)
  let acc = 0
  const arcs = segments.map((s) => {
    const a0 = (acc / total) * 360
    acc += s.weight
    return { s, a0, a1: (acc / total) * 360 }
  })
  useEffect(() => {
    if (result === null) return
    const { a0, a1 } = arcs[result]
    const jitter = (a1 - a0) * (0.15 + Math.random() * 0.7)
    const target = 360 - (a0 + jitter)
    setRot((r) => (first.current ? target : r - (r % 360) + 360 * 6 + target))
    if (!first.current) setTimeout(() => buzz(120), 4200)
    first.current = false
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spinId])
  const pt = (deg: number, r = 100) => {
    const rad = ((deg - 90) * Math.PI) / 180
    return `${110 + r * Math.cos(rad)} ${110 + r * Math.sin(rad)}`
  }
  return (
    <div className="relative mx-auto aspect-square w-full max-w-80">
      <svg viewBox="0 0 220 220" className="size-full drop-shadow-xl" role="img" aria-label="Roue">
        <g style={{ transform: `rotate(${rot}deg)`, transformOrigin: '110px 110px', transition: 'transform 4.2s cubic-bezier(.15,.75,.1,1)' }}>
          {arcs.map(({ s, a0, a1 }, i) => {
            const mid = (a0 + a1) / 2
            const large = a1 - a0 > 180 ? 1 : 0
            return (
              <g key={i}>
                {segments.length === 1 ? (
                  <circle cx="110" cy="110" r="100" fill={COLORS[i % COLORS.length]} />
                ) : (
                  <path d={`M110 110 L${pt(a0)} A100 100 0 ${large} 1 ${pt(a1)} Z`} fill={COLORS[i % COLORS.length]} stroke="#0F0F23" strokeWidth="1.5" />
                )}
                <text
                  x="110"
                  y="110"
                  transform={`rotate(${mid - 90} 110 110) translate(52 0)`}
                  fill={INK}
                  fontSize={segments.length > 12 ? 7 : 9}
                  fontWeight="800"
                  dominantBaseline="middle"
                  fontFamily="Nunito, sans-serif"
                >
                  {s.label.length > 14 ? s.label.slice(0, 13) + '…' : s.label}
                </text>
              </g>
            )
          })}
        </g>
        <circle cx="110" cy="110" r="14" fill="#0F0F23" stroke="#fff" strokeWidth="3" />
        <path d="M110 4 L100 22 L120 22 Z" fill="#fff" stroke="#0F0F23" strokeWidth="2" />
      </svg>
    </div>
  )
}

function Editor({ s, act, names }: { s: S; act: GameProps<S>['act']; names: string[] }) {
  const [title, setTitle] = useState(s.title)
  const [segs, setSegs] = useState<Segment[]>(s.segments)
  const [code, setCode] = useState('')
  const saved = load<SavedPack[]>(K.packs, []).filter((p) => p.kind === 'wheel')
  const upd = (i: number, v: Partial<Segment>) => setSegs((x) => x.map((sg, j) => (j === i ? { ...sg, ...v } : sg)))
  const ok = segs.length >= 2 && segs.length <= 24 && segs.every((sg) => sg.label.trim())
  const use = async (id: string) => {
    try {
      const p = await fetchPack(id)
      if (p.kind !== 'wheel') throw new Error('Ce code n’est pas une roue')
      setTitle(p.name)
      setSegs(p.items)
      if (!saved.some((x) => x.id === p.id)) store(K.packs, [...load<SavedPack[]>(K.packs, []), { id: p.id, name: p.name, gameId: 'roue', kind: 'wheel' }])
      setCode('')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Roue introuvable')
    }
  }
  const save = async () => {
    try {
      const mine = saved.find((p) => p.name === title.trim() && p.editKey)
      const p = await savePack({ id: mine?.id, editKey: mine?.editKey, kind: 'wheel', gameId: 'roue', name: title.trim() || 'Ma roue', items: segs })
      toast.success(`Roue enregistrée : code ${p.id}`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Erreur')
    }
  }
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {presets(names).map((p) => (
          <Button key={p.name} variant="secondary" size="sm" className="h-10 rounded-full" onClick={() => (setTitle(p.title), setSegs(p.segments))}>
            {p.name}
          </Button>
        ))}
        {saved.map((p) => (
          <Button key={p.id} variant="outline" size="sm" className="h-10 rounded-full" onClick={() => use(p.id)}>
            {p.name}
          </Button>
        ))}
      </div>
      <Input aria-label="Titre de la roue" value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} className="h-12 text-lg font-semibold" />
      <ul className="flex flex-col gap-2">
        {segs.map((sg, i) => (
          <li key={i} className="flex items-center gap-2">
            <span className="size-4 shrink-0 rounded-full" style={{ background: COLORS[i % COLORS.length] }} aria-hidden />
            <Input aria-label={`Case ${i + 1}`} value={sg.label} maxLength={40} onChange={(e) => upd(i, { label: e.target.value })} className="h-11 flex-1" />
            <div className="flex items-center rounded-xl bg-card" aria-label={`Poids ${sg.weight}`}>
              <Button variant="ghost" size="icon" aria-label="Moins probable" onClick={() => upd(i, { weight: Math.max(1, sg.weight - 1) })}>
                <Minus />
              </Button>
              <span className="w-5 text-center font-bold tabular-nums">{sg.weight}</span>
              <Button variant="ghost" size="icon" aria-label="Plus probable" onClick={() => upd(i, { weight: Math.min(10, sg.weight + 1) })}>
                <Plus />
              </Button>
            </div>
            <Button variant="ghost" size="icon" aria-label="Supprimer la case" disabled={segs.length <= 2} onClick={() => setSegs((x) => x.filter((_, j) => j !== i))}>
              <Trash2 />
            </Button>
          </li>
        ))}
      </ul>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" size="lg" disabled={segs.length >= 24} onClick={() => setSegs((x) => [...x, seg(`Case ${x.length + 1}`)])}>
          <Plus /> Ajouter une case
        </Button>
        <Button variant="secondary" size="lg" disabled={!ok} onClick={save}>
          <Save /> Enregistrer
        </Button>
      </div>
      <div className="flex gap-2">
        <Input aria-label="Code d’une roue" placeholder="Code d’une roue d’un ami" value={code} maxLength={6} onChange={(e) => setCode(e.target.value.toUpperCase())} className="h-11 uppercase" />
        <Button variant="secondary" size="lg" className="h-11" disabled={code.length < 6} onClick={() => use(code)}>
          Charger
        </Button>
      </div>
      <BottomBar>
        <Button size="xl" disabled={!ok} onClick={() => act({ t: 'set', title, segments: segs })}>
          Utiliser cette roue
        </Button>
      </BottomBar>
    </>
  )
}

export default function Roue({ s, host, act }: GameProps<S>) {
  const [spinning, setSpinning] = useState(false)
  useEffect(() => {
    if (!s.spinId) return
    setSpinning(true)
    const t = setTimeout(() => setSpinning(false), 4300)
    return () => clearTimeout(t)
  }, [s.spinId])

  if (s.phase === 'edit') return host ? <Editor s={s} act={act} names={s.players.map((p) => p.name)} /> : <p className="rounded-2xl bg-muted/50 p-4 text-center">L’hôte prépare la roue…</p>

  const res = s.result !== null ? s.segments[s.result] : null
  return (
    <>
      <h2 className="text-center text-2xl font-black text-balance">{s.title}</h2>
      <Wheel segments={s.segments} result={s.result} spinId={s.spinId} />
      <p className="min-h-12 text-center font-display text-4xl font-black" aria-live="polite">
        {spinning ? '…' : res?.label}
      </p>
      {s.history.length > 1 && <p className="text-center text-sm text-muted-foreground">Avant : {s.history.slice(1).join(' · ')}</p>}
      <BottomBar>
        <Button size="xl" disabled={spinning} onClick={() => act({ t: 'spin' })}>
          Lancer la roue
        </Button>
        {host && (
          <div className="grid grid-cols-2 gap-2">
            <Button size="lg" variant="secondary" onClick={() => act({ t: 'edit' })}>
              <Pencil /> Modifier
            </Button>
            <Button size="lg" variant="secondary" onClick={() => act({ t: 'finish' })}>
              Terminer
            </Button>
          </div>
        )}
      </BottomBar>
    </>
  )
}
