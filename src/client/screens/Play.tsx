import { UserPlus, Users } from 'lucide-react'
import { motion, useMotionValue, useTransform, type MotionValue } from 'motion/react'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router'
import { GAMES, type GameMeta } from '@shared/games/meta.ts'
import { GameArt } from '@/components/GameArt'
import { Avatar } from '@/components/kit'
import type { Session } from '@/lib/session'
import { K, load, store } from '@/lib/store'
import { GameDrawer } from './Lobby'

const INK = '#0F0F23'
const bg = (c: string) => `linear-gradient(160deg, color-mix(in oklch, ${c} 70%, white), ${c})`

const spring = { type: 'spring', stiffness: 400, damping: 22 } as const

function BigCard({ g, session, onPlay, index, progress }: { g: GameMeta; session: Session; onPlay(): void; index: number; progress: MotionValue<number> }) {
  const shown = session.players.slice(0, 3)
  // -1 … 0 … 1 : where this card is relative to the centre of the carousel
  const pos = useTransform(progress, (v) => v - index)
  const scale = useTransform(pos, [-1, 0, 1], [0.86, 1, 0.86])
  const rotate = useTransform(pos, [-1, 0, 1], [7, 0, -7])
  const artX = useTransform(pos, [-1, 0, 1], [140, 0, -140])
  const titleX = useTransform(pos, [-1, 0, 1], [60, 0, -60])
  return (
    <motion.article
      style={{
        background: bg(g.color),
        color: INK,
        scale,
        rotate,
        // must stay inside the slot's 40px bottom padding: the horizontal scroller clips vertically too
        boxShadow: `0 14px 26px -12px color-mix(in srgb, ${g.color} calc(var(--card-glow) * 100%), transparent), 0 4px 10px -4px rgb(0 0 0 / 0.15)`,
      }}
      className="relative flex h-full max-h-[24rem] w-full flex-col justify-end rounded-hero p-5 lg:max-h-[44rem] lg:p-7"
    >
      {/* the 3D object pops out of the card, top right, like a sticker */}
      <motion.div style={{ x: artX }} className="pointer-events-none absolute -top-12 -right-5 aspect-square h-[78%] max-h-64 lg:max-h-80">
        <motion.div
          className="flex size-full items-center justify-center"
          animate={{ y: [0, -12, 0], rotate: [-3, 3, -3] }}
          transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut', delay: (index % 4) * 0.3 }}
        >
          <GameArt meta={g} className="size-full object-contain drop-shadow-[0_18px_18px_rgb(15_15_35/0.35)]" iconClass="size-36 opacity-90" />
        </motion.div>
      </motion.div>
      <motion.h2 style={{ x: titleX }} className="relative font-display text-[2.5rem] leading-[0.95] font-semibold tracking-[-0.04em] xl:text-5xl">
        {g.name}
      </motion.h2>
      <div className="mt-4 flex items-center justify-between">
        <motion.button
          onClick={onPlay}
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.9 }}
          transition={spring}
          className="h-12 rounded-full bg-[#0a0a0a] px-7 text-base font-semibold text-white"
        >
          Jouer
        </motion.button>
        <span className="flex items-center lg:max-xl:hidden" aria-label={`${session.players.length} joueurs dans le salon, ${g.min} minimum`}>
          {shown.map((p) => (
            <Avatar key={p.id} p={p} size={30} className="-ml-2 rounded-full ring-2 ring-white/80" />
          ))}
          {session.players.length > shown.length && (
            <span className="-ml-2 flex size-[30px] items-center justify-center rounded-full bg-white text-xs font-black ring-2 ring-white/80">+{session.players.length - shown.length}</span>
          )}
          <span className="ml-2 flex items-center gap-1 text-xs font-bold">
            <Users className="size-3.5" aria-hidden /> {g.min}+
          </span>
        </span>
      </div>
    </motion.article>
  )
}

const wideQuery = typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)') : null
/** Computer layout (lg): a single dashboard page, the thumbnails become a grid. */
export const useWide = () =>
  useSyncExternalStore(
    (cb) => (wideQuery?.addEventListener('change', cb), () => wideQuery?.removeEventListener('change', cb)),
    () => !!wideQuery?.matches,
  )

/** "Jouer" tab: one big card per game (swipe) and a strip of thumbnails. */
export function Play({ session, count, salon, note }: { session: Session; count: number; salon: string; note?: string }) {
  const [i, setI] = useState(() => Math.min(load<number>(K.lastGame, 0), GAMES.length - 1))
  const [open, setOpen] = useState<GameMeta | null>(null)
  const track = useRef<HTMLDivElement>(null)
  // carousel position in cards (0 = first game), updated on every scroll event
  const at = useMotionValue(i)
  // keep the selected thumbnail visible in its strip
  useEffect(() => {
    document.getElementById(`thumb-${GAMES[i].id}`)?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
  }, [i])
  const go = (n: number) => {
    const t = track.current
    if (t) t.scrollTo({ left: n * t.clientWidth, behavior: 'smooth' })
  }
  const g = GAMES[i]
  const wide = useWide()

  return (
    // exactly one screen tall: header, card (takes what is left), description, thumbnail strip
    <div className="flex h-[calc(100dvh-max(env(safe-area-inset-top),1.25rem)-5.5rem-max(env(safe-area-inset-bottom),0.75rem))] min-h-0 flex-col gap-3 lg:grid lg:h-full lg:grid-cols-[minmax(0,19rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] 2xl:grid-cols-[minmax(0,28rem)_minmax(0,1fr)] lg:grid-rows-[auto_minmax(0,1fr)] lg:gap-x-10 lg:gap-y-2">
      <header className="flex items-center justify-between gap-3 lg:col-span-2">
        <h1 className="text-3xl leading-tight font-black lg:text-4xl">On joue à quoi ?</h1>
        {note ? (
          <span className="shrink-0 flex h-10 items-center rounded-full bg-card px-4 text-sm font-medium whitespace-nowrap">{note}</span>
        ) : count < 2 ? (
          <Link to={salon} aria-label="Ajouter des joueurs dans le salon" className="flex h-10 shrink-0 items-center gap-1 rounded-full bg-primary pr-4 pl-3 text-sm lg:hidden font-semibold whitespace-nowrap text-primary-foreground">
            <UserPlus className="size-4" aria-hidden /> Joueurs
          </Link>
        ) : (
          <Link to={salon} className="flex h-10 shrink-0 items-center rounded-full bg-card px-4 text-sm font-medium lg:hidden whitespace-nowrap">
            {count} joueurs
          </Link>
        )}
      </header>

      {/* the card and its description read as one group; the thumbnail strip is a separate one */}
      <div className="flex min-h-0 flex-1 flex-col gap-1">
      <div
        ref={(el) => {
          track.current = el
          if (el && !el.dataset.ready) {
            el.dataset.ready = '1'
            el.scrollLeft = i * el.clientWidth // restore the last game without animation
            at.set(i)
          }
        }}
        onScroll={(e) => {
          const t = e.currentTarget
          at.set(t.scrollLeft / t.clientWidth)
          const n = Math.round(t.scrollLeft / t.clientWidth)
          if (n !== i && GAMES[n]) {
            setI(n)
            store(K.lastGame, n)
          }
        }}
        className="-mx-4 flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto lg:mx-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        aria-label="Jeux"
      >
        {GAMES.map((x) => (
          <div key={x.id} className="flex h-full w-full shrink-0 snap-center flex-col justify-center px-5 pt-12 pb-10">
            <BigCard g={x} index={GAMES.indexOf(x)} progress={at} session={session} onPlay={() => setOpen(x)} />
          </div>
        ))}
      </div>

      <p className="line-clamp-2 min-h-12 px-1 text-base text-muted-foreground" aria-live="polite">
        {g.tagline}
      </p>
      </div>

      <div className="-mx-4 flex shrink-0 gap-4 overflow-x-auto px-5 pt-5 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:mx-0 lg:grid lg:grid-cols-3 lg:content-center-safe xl:grid-cols-4 lg:overflow-x-visible lg:overflow-y-auto lg:px-2 lg:pt-8 lg:pb-6 2xl:grid-cols-5 min-[112rem]:grid-cols-6" role="tablist" aria-label="Choisir un jeu">
        {GAMES.map((x, n) => (
          <motion.button
            key={x.id}
            id={`thumb-${x.id}`}
            role="tab"
            aria-selected={n === i}
            aria-label={x.name}
            onClick={() => go(n)}
            whileTap={{ scale: 0.88 }}
            whileHover={wide ? { y: n === i ? -8 : -3 } : undefined}
            animate={{ scale: n === i ? (wide ? 1.06 : 1.18) : 1, y: n === i ? -6 : 0 }}
            transition={spring}
            className="relative flex size-20 shrink-0 items-center justify-center rounded-2xl p-1.5 lg:aspect-square lg:min-h-0 xl:aspect-[4/5] lg:size-auto lg:flex-col lg:gap-1 lg:rounded-3xl lg:p-3"
            style={{ background: bg(x.color), color: INK }}
          >
            <GameArt meta={x} className="size-full min-h-0 object-contain" iconClass="size-9" />
            <span className="hidden w-full shrink-0 text-center font-display text-[13px] leading-tight font-semibold text-balance xl:line-clamp-2">{x.name}</span>
          </motion.button>
        ))}
      </div>

      {open && <GameDrawer meta={open} session={session} count={count} onClose={() => setOpen(null)} />}
    </div>
  )
}
