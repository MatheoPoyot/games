import { Hand } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { results, type S } from '@shared/games/petitbac.ts'
import { Avatar, BottomBar } from '@/components/kit'
import { Gain, Timer } from '@/components/game-kit'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { NextBar, Sent } from './common'
import type { GameProps } from './types'

export default function PetitBac({ s, me, can, host, local, act, player, color }: GameProps<S>) {
  const [vals, setVals] = useState<string[]>([])
  const latest = useRef(vals)
  latest.current = vals
  useEffect(() => setVals(s.cats.map(() => '')), [s.round, me, s.cats])
  const send = (stop = false) => act({ t: 'submit', answers: latest.current, stop })
  const full = vals.length === s.cats.length && vals.every((v) => v.trim())

  // Someone shouted "Stop !": hand in what you have.
  useEffect(() => {
    if (s.stopped && can) send()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.stopped, can])

  const Letter = (
    <section className="flex items-center gap-4 rounded-3xl p-4" style={{ background: color, color: '#0F0F23' }}>
      <span className="font-display text-7xl leading-none font-black">{s.letter}</span>
      <span className="text-sm font-bold">Tous les mots commencent par {s.letter}</span>
    </section>
  )

  if (s.phase === 'write')
    return (
      <>
        {Letter}
        {can ? (
          <>
            <Timer key={`${me}-${s.round}`} seconds={s.time} onEnd={() => send()} />
            <form
              className="flex flex-col gap-3"
              onSubmit={(e) => {
                e.preventDefault()
                send()
              }}
            >
              {s.cats.map((c, i) => (
                <div key={c} className="flex flex-col gap-1">
                  <label htmlFor={`pb-${i}`} className="text-sm font-semibold">
                    {c}
                  </label>
                  <Input
                    id={`pb-${i}`}
                    autoComplete="off"
                    autoCapitalize="words"
                    enterKeyHint={i === s.cats.length - 1 ? 'done' : 'next'}
                    maxLength={30}
                    value={vals[i] ?? ''}
                    onChange={(e) => setVals((v) => v.map((x, j) => (j === i ? e.target.value : x)))}
                    onKeyDown={(e) => {
                      if (e.key !== 'Enter' || i === s.cats.length - 1) return
                      e.preventDefault()
                      document.getElementById(`pb-${i + 1}`)?.focus()
                    }}
                    className="h-12 rounded-xl text-lg"
                    placeholder={`${s.letter}…`}
                  />
                </div>
              ))}
              <BottomBar>
                {!local && full ? (
                  <div className="grid grid-cols-2 gap-2">
                    <Button type="button" size="xl" variant="secondary" onClick={() => send()}>
                      Valider
                    </Button>
                    <Button type="button" size="xl" variant="destructive" onClick={() => send(true)}>
                      <Hand /> Stop !
                    </Button>
                  </div>
                ) : (
                  <Button size="xl" type="submit">
                    Valider
                  </Button>
                )}
              </BottomBar>
            </form>
          </>
        ) : (
          me && s.submitted.includes(me) && <Sent>Copie rendue</Sent>
        )}
      </>
    )

  const pts = results(s)
  const total = (pid: string) => (pts[pid] ?? []).reduce((a, b) => a + b, 0)
  const ids = s.players.map((p) => p.id).filter((id) => s.answers[id])
  return (
    <>
      {Letter}
      {s.stopped && <p className="text-center text-sm text-muted-foreground">{player(s.stopped).name} a crié Stop !</p>}
      {host && <p className="text-sm text-muted-foreground">Une réponse douteuse ? Touche-la pour la refuser (ou la rétablir).</p>}
      {s.cats.map((c, i) => (
        <section key={c} className="rounded-2xl bg-card p-3">
          <h3 className="mb-2 font-display font-black">{c}</h3>
          <ul className="flex flex-col gap-1">
            {ids.map((id) => {
              const a = s.answers[id][i]
              const refused = s.rejected.includes(`${id}:${i}`)
              const n = pts[id]?.[i] ?? 0
              return (
                <li key={id}>
                  <button
                    disabled={!host || !a}
                    onClick={() => act({ t: 'reject', pid: id, i })}
                    aria-pressed={refused}
                    className="flex min-h-11 w-full items-center gap-2 rounded-xl px-2 text-left disabled:cursor-default"
                  >
                    <Avatar p={player(id)} size={24} />
                    <span className={cn('min-w-0 flex-1 truncate', (!n || refused) && 'text-muted-foreground', a && !n && 'line-through')}>{a || '—'}</span>
                    {refused && <span className="text-xs text-destructive">refusé</span>}
                    {n > 0 ? <Gain n={n} /> : <span className="w-8 text-center text-sm text-muted-foreground">0</span>}
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
      <section className="flex flex-wrap gap-2">
        {ids
          .sort((x, y) => total(y) - total(x))
          .map((id) => (
            <span key={id} className="flex items-center gap-1.5 rounded-full bg-card py-1 pr-3 pl-1 text-sm">
              <Avatar p={player(id)} size={24} /> {player(id).name} <b>+{total(id)}</b>
            </span>
          ))}
      </section>
      <NextBar s={s} host={host} act={act} />
    </>
  )
}
