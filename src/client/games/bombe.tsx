import { Bomb, Volume2, VolumeX } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { S, Where } from '@shared/games/bombe.ts'
import { Avatar, BottomBar } from '@/components/kit'
import { Gain } from '@/components/game-kit'
import { Button } from '@/components/ui/button'
import { buzz } from '@/lib/device'
import { explosion, isMuted, setMuted, tick } from '@/lib/sound'
import { cn } from '@/lib/utils'
import { NextBar } from './common'
import type { GameProps } from './types'

const WHERE: Record<Where, string> = {
  partout: 'n’importe où dans le mot',
  debut: 'au début du mot',
  milieu: 'au milieu du mot',
  fin: 'à la fin du mot',
}

export default function Bombe({ s, can, host, act, player, color }: GameProps<S>) {
  const [muted, setM] = useState(isMuted())
  const holder = player(s.holder)
  const next = player(s.order[(s.order.indexOf(s.holder) + 1) % s.order.length])

  // Same steady tick on every phone: it must never hint at the remaining time.
  useEffect(() => {
    if (s.phase !== 'live') return
    let n = 0
    const t = setInterval(() => tick(n++ % 2 === 0), 500)
    return () => clearInterval(t)
  }, [s.phase])

  const prev = useRef(s.phase)
  useEffect(() => {
    if (prev.current === 'live' && s.phase === 'boom') {
      explosion()
      buzz(700)
    }
    prev.current = s.phase
  }, [s.phase])

  if (s.phase === 'boom') {
    const loser = player(s.loser!)
    return (
      <>
        <motion.section
          initial={{ scale: 0.2, rotate: -12, opacity: 0 }}
          animate={{ scale: [0.2, 1.15, 1], rotate: [-12, 6, 0], opacity: 1 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="flex flex-col items-center gap-3 rounded-3xl bg-destructive p-8 text-center text-white"
        >
          <p className="font-display text-6xl font-black">BOUM !</p>
          <Avatar p={loser} size={72} />
          <p className="text-xl font-bold">{loser.name} avait la bombe</p>
          <p className="text-sm opacity-90">
            Syllabe « {s.syllable} » · {s.passes} passe{s.passes > 1 ? 's' : ''}
          </p>
        </motion.section>
        <p className="flex items-center justify-center gap-2 text-center font-semibold">
          Tous les autres <Gain n={1} />
        </p>
        <NextBar s={s} host={host} act={act} />
      </>
    )
  }

  return (
    <>
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground">Trouve un mot avec la syllabe {WHERE[s.where]}</p>
        <Button
          variant="ghost"
          size="icon"
          aria-label={muted ? 'Activer le son' : 'Couper le son'}
          onClick={() => {
            setMuted(!muted)
            setM(!muted)
          }}
        >
          {muted ? <VolumeX /> : <Volume2 />}
        </Button>
      </div>
      <section className="flex flex-col items-center gap-2 rounded-3xl p-6 text-center" style={{ background: color, color: '#0F0F23' }}>
        <p className="font-display text-7xl font-black">{s.syllable}</p>
        <p className="text-sm font-medium">{WHERE[s.where]}</p>
      </section>

      <div className="flex flex-col items-center gap-2">
        <motion.div
          animate={s.phase === 'live' ? { rotate: [-7, 7, -7], scale: [1, 1.06, 1] } : { rotate: 0, scale: 1 }}
          transition={s.phase === 'live' ? { duration: 0.35, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.2 }}
        >
          <Bomb className={cn('size-20', s.phase === 'live' && 'text-destructive')} aria-hidden />
        </motion.div>
        <p className="flex items-center gap-2 text-lg" aria-live="polite">
          <Avatar p={holder} size={32} /> La bombe est chez <b>{holder.name}</b>
        </p>
      </div>

      {can && (
        <BottomBar>
          {s.phase === 'ready' ? (
            <Button size="xl" className="h-20 text-2xl" onClick={() => act({ t: 'light' })}>
              Allumer la mèche
            </Button>
          ) : (
            <Button size="xl" className="h-24 text-2xl" onClick={() => act({ t: 'pass' })}>
              Trouvé ! Passe à {next.name} →
            </Button>
          )}
        </BottomBar>
      )}
    </>
  )
}
