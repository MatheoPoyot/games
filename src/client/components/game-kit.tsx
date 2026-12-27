import { Check, Hand, RotateCcw } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { Player, PlayerId } from '@shared/types.ts'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { buzz } from '@/lib/device'
import { cn } from '@/lib/utils'
import { Avatar, BottomBar, Screen } from './kit'

/** Single phone: hides the screen until the right person holds the phone. */
export function PassPhone({ p, onReady, hint }: { p: Player; onReady(): void; hint?: string }) {
  return (
    <Screen className="items-center justify-center text-center">
      <div className="flex flex-col items-center gap-5 animate-in fade-in zoom-in-95 duration-300">
        <Hand className="size-10 text-muted-foreground" aria-hidden />
        <p className="text-lg text-muted-foreground">Passe le téléphone à</p>
        <motion.div initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 12 }}>
          <Avatar p={p} size={96} />
        </motion.div>
        <p className="font-display text-4xl font-black">{p.name}</p>
        <p className="max-w-xs text-sm text-muted-foreground">{hint ?? 'Les autres, on ne regarde pas l’écran !'}</p>
      </div>
      <BottomBar>
        <Button size="xl" onClick={onReady}>
          C’est moi, {p.name}
        </Button>
      </BottomBar>
    </Screen>
  )
}

/** Single phone: after secret inputs, put the phone in the middle before showing results. */
export function RevealGate({ onReady, title = 'Tout le monde a répondu', label = 'Révéler' }: { onReady(): void; title?: string; label?: string }) {
  return (
    <Screen className="items-center justify-center text-center">
      <Check className="size-14 text-success" aria-hidden />
      <p className="font-display text-3xl font-black">{title}</p>
      <p className="text-muted-foreground">Pose le téléphone au milieu de la table.</p>
      <BottomBar>
        <Button size="xl" onClick={onReady}>
          {label}
        </Button>
      </BottomBar>
    </Screen>
  )
}

export function Waiting({ ids, players, label = 'En attente de' }: { ids: PlayerId[]; players: Player[]; label?: string }) {
  const list = players.filter((p) => ids.includes(p.id))
  if (!list.length) return null
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl bg-muted/50 p-4 text-center" role="status" aria-live="polite">
      <p className="text-sm text-muted-foreground">{label}</p>
      <div className="flex flex-wrap justify-center gap-2">
        {list.map((p) => (
          <span key={p.id} className="flex items-center gap-1.5 rounded-full bg-card py-1 pr-3 pl-1 text-sm">
            <Avatar p={p} size={24} className="animate-pulse" /> {p.name}
          </span>
        ))}
      </div>
    </div>
  )
}

/** Visual countdown only (shortcut: not enforced server-side, the lead decides when time is up). */
export function Timer({ seconds, running = true, onEnd }: { seconds: number; running?: boolean; onEnd?(): void }) {
  const [left, setLeft] = useState(seconds)
  const end = useRef(onEnd)
  end.current = onEnd // a new callback each render must not restart the countdown
  useEffect(() => setLeft(seconds), [seconds])
  useEffect(() => {
    if (!running) return
    if (left <= 0) {
      buzz(300)
      end.current?.()
      return
    }
    const t = setTimeout(() => setLeft((l) => l - 1), 1000)
    return () => clearTimeout(t)
  }, [left, running])
  return (
    <div className="flex items-center gap-3" role="timer" aria-live="off">
      <Progress value={(left / seconds) * 100} className="h-3" />
      <span className={cn('w-12 text-right font-display text-2xl font-black tabular-nums', left <= 5 && 'text-accent')}>{left}s</span>
    </div>
  )
}

/** Tap players one by one to build an order (no drag & drop needed on mobile). */
export function TapOrder({ players, value, onChange, labels }: { players: Player[]; value: PlayerId[]; onChange(v: PlayerId[]): void; labels?: [string, string] }) {
  const toggle = (id: PlayerId) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id])
  return (
    <div className="flex flex-col gap-3">
      {labels && (
        <p className="text-sm text-muted-foreground">
          Touche dans l’ordre, de <b className="text-foreground">{labels[0]}</b> à <b className="text-foreground">{labels[1]}</b>.
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        {players.map((p) => {
          const rank = value.indexOf(p.id)
          return (
            <button
              key={p.id}
              onClick={() => toggle(p.id)}
              aria-pressed={rank >= 0}
              className={cn(
                'flex min-h-14 items-center gap-2 rounded-2xl border-2 bg-card px-3 py-2 text-left transition-colors',
                rank >= 0 ? 'border-foreground bg-foreground/5' : 'border-transparent',
              )}
            >
              <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-full font-display font-black', rank >= 0 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>
                {rank >= 0 ? rank + 1 : '·'}
              </span>
              <Avatar p={p} size={28} />
              <span className="truncate font-medium">{p.name}</span>
            </button>
          )
        })}
      </div>
      {value.length > 0 && (
        <Button variant="ghost" size="sm" className="self-start" onClick={() => onChange([])}>
          <RotateCcw /> Recommencer
        </Button>
      )}
    </div>
  )
}

/** Pick one player (votes). */
export function PlayerPicker({ players, value, onChange }: { players: Player[]; value: PlayerId | null; onChange(id: PlayerId): void }) {
  return (
    <div className="grid grid-cols-2 gap-2" role="radiogroup">
      {players.map((p) => (
        <button
          key={p.id}
          role="radio"
          aria-checked={value === p.id}
          onClick={() => onChange(p.id)}
          className={cn(
            'flex min-h-14 items-center gap-2 rounded-2xl border-2 bg-card px-3 py-2 text-left transition-colors',
            value === p.id ? 'border-foreground bg-foreground/5' : 'border-transparent',
          )}
        >
          <Avatar p={p} size={32} />
          <span className="truncate font-medium">{p.name}</span>
        </button>
      ))}
    </div>
  )
}

/** Choice buttons (QCM, options). */
export function Choices<T extends string | number>({ items, value, onChange, correct, disabled }: { items: { value: T; label: string }[]; value: T | null; onChange(v: T): void; correct?: T; disabled?: boolean }) {
  return (
    <div className="flex flex-col gap-2" role="radiogroup">
      {items.map((it) => {
        const state = correct === undefined ? (value === it.value ? 'sel' : '') : it.value === correct ? 'good' : value === it.value ? 'bad' : ''
        return (
          <button
            key={String(it.value)}
            role="radio"
            aria-checked={value === it.value}
            disabled={disabled}
            onClick={() => onChange(it.value)}
            className={cn(
              'min-h-14 rounded-2xl border-2 bg-card px-4 py-3 text-left text-lg font-semibold transition-colors disabled:cursor-default',
              state === 'sel' && 'border-foreground bg-foreground/5',
              state === 'good' && 'border-success bg-success/15',
              state === 'bad' && 'border-destructive bg-destructive/15',
              !state && 'border-transparent',
            )}
          >
            {it.label}
          </button>
        )
      })}
    </div>
  )
}

/** "+2" badges next to names in reveals. */
export function Gain({ n }: { n: number }) {
  if (!n) return null
  return (
    <motion.span
      initial={{ scale: 0, rotate: -20 }}
      animate={{ scale: 1, rotate: 0 }}
      transition={{ type: 'spring', stiffness: 500, damping: 14, delay: 0.15 }}
      className="inline-block shrink-0 whitespace-nowrap rounded-full bg-success/20 px-2 py-0.5 font-display text-sm font-black text-success"
    >
      +{n}
    </motion.span>
  )
}
