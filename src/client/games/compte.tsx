import { useEffect, useState } from 'react'
import type { S } from '@shared/games/compte.ts'
import { Avatar, BottomBar, Prompt } from '@/components/kit'
import { Gain } from '@/components/game-kit'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NextBar, Sent } from './common'
import type { GameProps } from './types'

const fmt = (n: number) => n.toLocaleString('fr-FR')

export default function Compte({ s, me, can, host, act, player, color }: GameProps<S>) {
  const [v, setV] = useState('')
  useEffect(() => setV(''), [s.round, me])
  const num = Number(v.replace(/\s/g, '').replace(',', '.'))
  const ok = v.trim() !== '' && Number.isFinite(num)

  if (s.phase === 'guess')
    return (
      <>
        <Prompt color={color} label="Question">{s.q.q}</Prompt>
        {can ? (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (ok) act({ t: 'guess', v: num })
            }}
          >
            <label htmlFor="cpt" className="mb-2 block text-sm text-muted-foreground">
              Ta réponse{s.q.u ? ` (${s.q.u})` : ''}
            </label>
            <Input id="cpt" autoFocus inputMode="decimal" autoComplete="off" value={v} onChange={(e) => setV(e.target.value)} className="h-16 rounded-2xl text-center font-display text-3xl font-black" placeholder="?" />
            <BottomBar>
              <Button size="xl" type="submit" disabled={!ok}>
                Valider
              </Button>
            </BottomBar>
          </form>
        ) : (
          me && s.submitted.includes(me) && <Sent />
        )}
      </>
    )

  return (
    <>
      <Prompt color={color} label="Question">{s.q.q}</Prompt>
      <section className="rounded-3xl p-5 text-center" style={{ background: color, color: '#0F0F23' }}>
        <p className="text-sm font-medium">Bonne réponse</p>
        <p className="font-display text-5xl font-black">
          {fmt(s.q.a!)} <span className="text-xl">{s.q.u}</span>
        </p>
        {s.q.f && <p className="mt-2 text-sm font-medium">{s.q.f}</p>}
      </section>
      <ol className="flex flex-col gap-2">
        {s.results.map((r, i) => (
          <li key={r.pid} className="flex items-center gap-3 rounded-2xl bg-card px-3 py-2 animate-in fade-in slide-in-from-bottom-2 fill-mode-both" style={{ animationDelay: `${i * 80}ms` }}>
            <Avatar p={player(r.pid)} size={32} />
            <span className="min-w-0 flex-1 truncate font-medium">{player(r.pid).name}</span>
            <span className="text-right">
              <span className="block font-display text-lg font-black tabular-nums">{fmt(r.v)}</span>
              <span className="block text-xs text-muted-foreground">{r.diff === 0 ? 'Pile !' : `écart ${fmt(Math.round(r.diff * 100) / 100)}`}</span>
            </span>
            <Gain n={s.gained[r.pid] ?? 0} />
          </li>
        ))}
      </ol>
      <NextBar s={s} host={host} act={act} />
    </>
  )
}
