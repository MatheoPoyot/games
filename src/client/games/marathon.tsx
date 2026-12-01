import { Suspense } from 'react'
import { META } from '@shared/games/meta.ts'
import type { S } from '@shared/games/marathon.ts'
import { GameIcon } from '@/components/icons'
import { Ranking } from '@/screens/GameShell'
import { NextBar } from './common'
import { UIS } from './index'
import type { GameProps } from './types'

export default function Marathon(props: GameProps<S>) {
  const { s, host, act } = props
  const meta = META[s.subId]
  if (s.phase === 'intro')
    return (
      <>
        <section className="flex flex-col items-center gap-3 rounded-3xl p-6 text-center animate-in zoom-in-90 fade-in duration-300" style={{ background: meta.color, color: '#0F0F23' }}>
          <p className="text-sm font-medium">Manche {s.round + 1}</p>
          <GameIcon name={meta.icon} className="size-14" />
          <p className="font-display text-4xl font-black">{meta.name}</p>
          <p className="font-medium">{meta.tagline}</p>
        </section>
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          {meta.rules.slice(0, 3).map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
        {s.round > 0 && <Ranking scores={s.scores} players={s.players} />}
        <NextBar s={s} host={host} act={act} label="C’est parti !" />
      </>
    )
  const Ui = UIS[s.subId]
  return (
    <Suspense fallback={null}>
      <Ui {...props} s={s.sub} color={meta.color} />
    </Suspense>
  )
}
