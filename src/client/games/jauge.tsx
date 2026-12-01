import { useEffect, useState } from 'react'
import type { S } from '@shared/games/jauge.ts'
import { Avatar, BottomBar, Prompt } from '@/components/kit'
import { Gain } from '@/components/game-kit'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { NextBar, Sent } from './common'
import type { GameProps } from './types'

function Gauge({ value, onChange, label }: { value: number; onChange(v: number): void; label: string }) {
  return (
    <div className="flex flex-col gap-4 rounded-3xl bg-card p-5">
      <p className="text-center font-display text-6xl font-black tabular-nums">{value}</p>
      <Slider aria-label={label} min={0} max={100} step={1} value={[value]} onValueChange={([v]) => onChange(v)} className="py-3 [&_[role=slider]]:size-8" />
      <div className="flex justify-between text-sm text-muted-foreground">
        <span>0 · pas du tout</span>
        <span>100 · à fond</span>
      </div>
    </div>
  )
}

export default function Jauge({ s, me, can, host, act, player, color }: GameProps<S>) {
  const [v, setV] = useState(50)
  useEffect(() => setV(50), [s.round, s.phase, me])
  const target = player(s.target)

  return (
    <>
      <div className="flex items-center gap-3">
        <Avatar p={target} size={44} />
        <p className="text-muted-foreground">
          Cible : <b className="text-foreground">{target.name}</b>
        </p>
      </div>
      <Prompt color={color}>{s.prompt}</Prompt>

      {s.phase === 'rate' &&
        (can ? (
          <>
            <Gauge value={v} onChange={setV} label="Ta note" />
            <BottomBar>
              <Button size="xl" onClick={() => act({ t: 'rate', v })}>
                Valider {v}
              </Button>
            </BottomBar>
          </>
        ) : me === s.target ? (
          <p className="rounded-2xl bg-muted/50 p-4 text-center">Les autres te notent en secret… Prépare-toi à deviner leur moyenne.</p>
        ) : (
          me && s.submitted.includes(me) && <Sent>Note envoyée</Sent>
        ))}

      {s.phase === 'guess' &&
        (can ? (
          <>
            <p className="font-semibold">{target.name}, quelle est la moyenne des autres d’après toi ?</p>
            <Gauge value={v} onChange={setV} label="Ta prédiction de la moyenne" />
            <BottomBar>
              <Button size="xl" onClick={() => act({ t: 'guess', v })}>
                Je pense {v}
              </Button>
            </BottomBar>
          </>
        ) : (
          <p className="rounded-2xl bg-muted/50 p-4 text-center">{target.name} devine la moyenne…</p>
        ))}

      {s.phase === 'reveal' && (
        <>
          <section className="relative rounded-3xl bg-card p-5 pt-10">
            <div className="relative h-4 rounded-full bg-gradient-to-r from-sky-400 via-violet-500 to-rose-500">
              {s.values.map((x, i) => (
                <span key={i} className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-white" style={{ left: `${x}%` }} aria-hidden />
              ))}
              <span className="absolute -top-8 -translate-x-1/2 rounded-lg bg-foreground px-2 py-0.5 text-sm font-black text-background" style={{ left: `${s.avg}%` }}>
                moy. {s.avg}
              </span>
              {s.guess !== null && (
                <span className="absolute top-6 -translate-x-1/2 rounded-lg px-2 py-0.5 text-sm font-black" style={{ left: `${s.guess}%`, background: color, color: '#0F0F23' }}>
                  {target.name.split(' ')[0]} : {s.guess}
                </span>
              )}
            </div>
            <p className="mt-10 text-center text-sm text-muted-foreground">Notes (anonymes) : {s.values.join(' · ') || '–'}</p>
          </section>
          <p className="flex items-center justify-center gap-2 text-center text-lg font-semibold">
            {s.guess === null ? `${target.name} n’a pas deviné` : s.gain ? `${target.name} gagne` : `Raté de ${Math.abs(s.guess - s.avg)} points`} <Gain n={s.gain} />
          </p>
          <NextBar s={s} host={host} act={act} />
        </>
      )}
    </>
  )
}
