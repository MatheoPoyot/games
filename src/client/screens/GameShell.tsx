import { ArrowLeft, Crown, Medal, Menu, RotateCcw, Trophy, X } from 'lucide-react'
import { motion } from 'motion/react'
import { Suspense, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { META } from '@shared/games/meta.ts'
import type { Player, PlayerId } from '@shared/types.ts'
import { Confetti } from '@/components/Confetti'
import { GameArt } from '@/components/GameArt'
import { Avatar, BottomBar, Photos, Screen } from '@/components/kit'
import { PassPhone, RevealGate, Waiting } from '@/components/game-kit'
import { Button } from '@/components/ui/button'
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/ui/drawer'
import { UIS } from '@/games'
import { buzz, useWakeLock } from '@/lib/device'
import type { Session } from '@/lib/session'
import { cn } from '@/lib/utils'

export function Ranking({ scores, players, me }: { scores: Record<PlayerId, number>; players: Player[]; me?: PlayerId | null }) {
  const rows = players.map((p) => ({ p, n: scores[p.id] ?? 0 })).sort((a, b) => b.n - a.n)
  return (
    <ol className="flex flex-col gap-2">
      {rows.map(({ p, n }, i) => (
        <li key={p.id} className={cn('flex items-center gap-3 rounded-2xl bg-card px-3 py-2', p.id === me && 'ring-2 ring-foreground/40')}>
          <span className="w-6 text-center font-display font-black text-muted-foreground">{i + 1}</span>
          <Avatar p={p} size={32} />
          <span className="flex-1 truncate font-medium">{p.name}</span>
          <span className="font-display text-xl font-black tabular-nums">{n}</span>
        </li>
      ))}
    </ol>
  )
}

function End({ session, players }: { session: Session; players: Player[] }) {
  const g = session.game!
  const rows = players.map((p) => ({ p, n: g.state.scores[p.id] ?? 0 })).sort((a, b) => b.n - a.n)
  const top = rows.slice(0, 3)
  const podium = [top[1], top[0], top[2]].filter(Boolean)
  const scored = g.id !== 'roue'
  return (
    <Screen>
      <div className="flex flex-col items-center gap-2 pt-4 text-center">
        <motion.div initial={{ y: -120, rotate: -40, scale: 0.4 }} animate={{ y: 0, rotate: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 11 }}>
          <Trophy className="size-14 fill-yellow-300 text-yellow-500" aria-hidden />
        </motion.div>
        <h1 className="text-4xl font-black">{scored ? `${top[0]?.p.name} gagne !` : 'Fin de la partie'}</h1>
        <p className="text-muted-foreground">{META[g.id].name}</p>
      </div>
      {scored && (
        <>
          <Confetti />
          <div className="flex items-end justify-center gap-3" aria-hidden>
            {podium.map(({ p, n }) => {
              const rank = rows.findIndex((r) => r.p.id === p.id)
              return (
                <motion.div
                  key={p.id}
                  className="flex w-24 flex-col items-center gap-2"
                  initial={{ opacity: 0, y: 40 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 0.3 + (2 - rank) * 0.25 }}
                >
                  <Avatar p={p} size={rank === 0 ? 64 : 48} />
                  <span className="max-w-full truncate text-sm font-semibold">{p.name}</span>
                  <div
                    className={cn('flex w-full flex-col items-center justify-start rounded-t-2xl pt-2 font-display font-black', ['h-28 bg-yellow-300', 'h-20 bg-slate-300', 'h-14 bg-orange-300'][rank])}
                    style={{ color: '#0F0F23' }}
                  >
                    <Medal className="size-5" />
                    {n}
                  </div>
                </motion.div>
              )
            })}
          </div>
          <Ranking scores={g.state.scores} players={players} me={session.me} />
        </>
      )}
      <BottomBar>
        {session.isHost ? (
          <>
            <Button size="xl" onClick={() => session.start(g.id, g.opts, g.packId)}>
              <RotateCcw /> Rejouer
            </Button>
            <Button size="lg" variant="secondary" onClick={() => session.abort()}>
              Choisir un autre jeu
            </Button>
          </>
        ) : (
          <p className="py-3 text-center text-muted-foreground">L’hôte choisit la suite…</p>
        )}
      </BottomBar>
    </Screen>
  )
}

/** Game states only carry ids and names: avatars find the room's photos through this context. */
export function GameShell({ session }: { session: Session }) {
  const photos = useMemo(() => Object.fromEntries(session.players.map((p) => [p.id, p.photo])), [session.players])
  return (
    <Photos.Provider value={photos}>
      {/* data-tv: on a computer the whole game is scaled up to be read from the sofa (index.css) */}
      <div data-tv className="contents">
        <Shell session={session} />
      </div>
    </Photos.Provider>
  )
}

function Shell({ session }: { session: Session }) {
  const g = session.game!
  const meta = META[g.id]
  const s = g.state
  const local = session.mode === 'local'
  const pend = g.pending
  const [menu, setMenu] = useState(false)
  const [confirmed, setConfirmed] = useState<PlayerId | null>(null)
  const [, rerender] = useReducer((x: number) => x + 1, 0)
  useWakeLock(true)

  const players = s.players
  const player = (id: PlayerId) => players.find((p) => p.id === id) ?? { id, name: '?', color: 0 }

  // Single phone: after the last secret input, ask to put the phone down before revealing.
  // Computed during render (idempotent) so the results never flash before the gate.
  const secretNow = pend.secret && pend.players.length > 0
  const last = useRef({ step: s.step, secret: secretNow, gate: null as number | null | undefined })
  if (last.current.step !== s.step) {
    if (local && last.current.secret && !secretNow) last.current.gate = s.step
    last.current.step = s.step
    last.current.secret = secretNow
  }

  let me = session.me
  if (local) me = pend.players[0] ?? null
  const can = !!me && pend.players.includes(me)

  // Online: vibrate when it becomes my turn.
  const wasCan = useRef(can)
  useEffect(() => {
    if (!local && can && !wasCan.current) buzz()
    wasCan.current = can
  }, [can, local])

  if (s.done) return <End session={session} players={players} />

  if (local && pend.secret && me && confirmed !== me) return <PassPhone p={player(me)} onReady={() => setConfirmed(me)} />
  if (local && last.current.gate === s.step)
    return (
      <RevealGate
        {...(g.id === 'intrus' && { title: 'Chacun a vu son mot', label: 'Commencer' })}
        onReady={() => {
          last.current.gate = null
          rerender()
        }}
      />
    )

  const Ui = UIS[g.id]
  const act = (a: Record<string, unknown>) => session.act({ ...a, t: String(a.t), step: s.step }, me ?? players[0]?.id)
  const offline = session.players.filter((p) => p.connected === false).map((p) => p.id)
  const stuck = !local && session.isHost && pend.players.length > 0 && !can
  // Without a host nobody can move on: let a player take over from inside the game.
  const lostHost = !session.isHost && session.claimHost ? session.players.find((p) => p.id === session.hostId && p.connected === false) : undefined

  return (
    <Screen className="gap-5">
      <header className="flex items-center gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl p-0.5" style={{ background: meta.color, color: '#0F0F23' }}>
          <GameArt meta={meta} className="size-full object-contain" iconClass="size-6" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-lg leading-tight font-black">{meta.name}</p>
          {s.rounds > 0 && g.id !== 'roue' && (
            <p className="text-sm text-muted-foreground">
              Manche {Math.min(s.round + 1, s.rounds)} / {s.rounds}
            </p>
          )}
        </div>
        <Button variant="secondary" size="icon-lg" onClick={() => setMenu(true)} aria-label="Scores et menu">
          <Menu />
        </Button>
      </header>

      <Suspense fallback={<p className="text-muted-foreground">Chargement…</p>}>
        <Ui s={s} me={me} can={can} pending={pend} host={session.isHost} local={local} color={meta.color} act={act} player={player} />
      </Suspense>

      {!local && pend.players.length > 0 && !can && <Waiting ids={pend.players} players={players} />}
      {stuck && (
        <Button variant="ghost" className="self-center text-muted-foreground" onClick={() => act({ t: 'force' })}>
          {pend.players.some((id) => offline.includes(id)) ? 'Quelqu’un est parti ? ' : ''}Ne plus attendre
        </Button>
      )}
      {lostHost && (
        <Button variant="secondary" size="lg" onClick={() => session.claimHost!()}>
          <Crown /> {lostHost.name} est parti·e : devenir l’hôte
        </Button>
      )}

      <Drawer open={menu} onOpenChange={setMenu}>
        <DrawerContent>
          <div className="mx-auto flex w-full max-w-md flex-col gap-4 overflow-y-auto px-4 pb-[max(env(safe-area-inset-bottom),1.5rem)]">
            <DrawerHeader className="px-0">
              <DrawerTitle className="text-2xl font-black">Scores</DrawerTitle>
              <DrawerDescription>{meta.name}</DrawerDescription>
            </DrawerHeader>
            <Ranking scores={s.scores} players={players} me={session.me} />
            <details className="rounded-2xl bg-muted/50 p-4">
              <summary className="cursor-pointer font-semibold">Règles</summary>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                {meta.rules.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </details>
            <Button size="lg" variant="secondary" onClick={() => setMenu(false)}>
              <ArrowLeft /> Retour au jeu
            </Button>
            {session.isHost && (
              <Button
                size="lg"
                variant="destructive"
                onClick={() => {
                  if (confirm('Arrêter la partie ? Les points de cette partie seront perdus.')) session.abort()
                }}
              >
                <X /> Arrêter la partie
              </Button>
            )}
          </div>
        </DrawerContent>
      </Drawer>
    </Screen>
  )
}
