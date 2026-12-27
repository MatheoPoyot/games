import { Crown } from 'lucide-react'
import { createContext, useContext, type ReactNode } from 'react'
import type { Player } from '@shared/types.ts'
import { colorOf, INK } from '@/lib/colors'
import { cn } from '@/lib/utils'

export function Screen({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <main
      className={cn(
        'mx-auto flex min-h-dvh w-full max-w-md flex-col gap-8 px-4 [@media(max-height:700px)]:gap-5 pt-[max(env(safe-area-inset-top),1.25rem)] pb-40',
        className,
      )}
    >
      {children}
    </main>
  )
}

/** Primary actions live at the bottom, in the thumb zone. */
export function BottomBar({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-background via-background/95 to-transparent pt-6 pb-[max(env(safe-area-inset-bottom),1rem)]">
      <div className="bottom-bar mx-auto flex w-full max-w-md flex-col gap-2 px-4">{children}</div>
    </div>
  )
}

/** Online, game states carry no photos: the room's photos are provided here by player id. */
export const Photos = createContext<Record<string, string | undefined>>({})

export function Avatar({ p, size = 40, off, crown, className }: { p: Pick<Player, 'name' | 'color'> & { id?: string; photo?: string }; size?: number; off?: boolean; crown?: boolean; className?: string }) {
  const photos = useContext(Photos)
  const photo = p.photo ?? (p.id ? photos[p.id] : undefined)
  return (
    <span className={cn('relative inline-flex shrink-0', className)} style={{ width: size, height: size }}>
      {photo ? (
        <img src={photo} alt="" draggable={false} style={{ background: colorOf(p.color) }} className={cn('size-full rounded-full object-cover select-none', off && 'opacity-40 grayscale')} />
      ) : (
        <span
          aria-hidden
          className={cn('flex size-full items-center justify-center rounded-full font-display font-black select-none', off && 'opacity-40 grayscale')}
          style={{ background: colorOf(p.color), color: INK, fontSize: size * 0.45 }}
        >
          {p.name.slice(0, 1).toUpperCase()}
        </span>
      )}
      {crown && <Crown aria-label="hôte" className="absolute -top-2 -right-1 size-4 fill-yellow-300 text-yellow-300" />}
    </span>
  )
}

export function PlayerTag({ p, off, crown, extra }: { p: Pick<Player, 'name' | 'color'> & { id?: string; photo?: string }; off?: boolean; crown?: boolean; extra?: ReactNode }) {
  return (
    <span className="inline-flex max-w-full min-w-0 items-center gap-2">
      <Avatar p={p} size={28} off={off} crown={crown} />
      <span className={cn('truncate font-medium', off && 'text-muted-foreground')}>{p.name}</span>
      {extra}
    </span>
  )
}

export function Title({ kicker, children }: { kicker?: ReactNode; children: ReactNode }) {
  return (
    <header className="flex flex-col gap-1">
      {kicker && <p className="text-sm font-medium text-muted-foreground">{kicker}</p>}
      <h1 className="text-3xl leading-tight font-black text-balance">{children}</h1>
    </header>
  )
}

/** The big prompt card shown in most games. */
export function Prompt({ children, color, label }: { children: ReactNode; color?: string; label?: ReactNode }) {
  return (
    <section
      className="animate-in fade-in zoom-in-95 rounded-3xl border-2 bg-card p-5 duration-300"
      style={{ borderColor: color ?? 'var(--border)' }}
    >
      {label && (
        <p className="mb-1 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
          <span className="size-2 rounded-full" style={{ background: color }} aria-hidden />
          {label}
        </p>
      )}
      <p className="font-display text-[1.7rem] leading-snug font-extrabold text-balance">{children}</p>
    </section>
  )
}

export function Section({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}
