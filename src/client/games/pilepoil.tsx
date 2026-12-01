import { ArrowDown, ArrowUp, Check, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { S } from '@shared/games/pilepoil.ts'
import { Avatar, BottomBar, Prompt } from '@/components/kit'
import { Gain, TapOrder } from '@/components/game-kit'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { NextBar } from './common'
import type { GameProps } from './types'

function Grid({ lo = 1, hi = 20, value, onChange, tried = [] }: { lo?: number; hi?: number; value: number | null; onChange(n: number): void; tried?: number[] }) {
  return (
    <div className="grid grid-cols-5 gap-2" role="radiogroup">
      {Array.from({ length: 20 }, (_, i) => i + 1).map((n) => {
        const out = n < lo || n > hi || tried.includes(n)
        return (
          <button
            key={n}
            role="radio"
            aria-checked={value === n}
            disabled={out}
            onClick={() => onChange(n)}
            className={cn('aspect-square rounded-xl border-2 bg-card font-display text-xl font-black transition-colors disabled:opacity-25', value === n ? 'border-foreground bg-foreground/5' : 'border-transparent')}
          >
            {n}
          </button>
        )
      })}
    </div>
  )
}

export default function PilePoil({ s, me, can, host, act, player, color }: GameProps<S>) {
  const [n, setN] = useState<number | null>(null)
  const [ids, setIds] = useState<string[]>([])
  useEffect(() => {
    setN(null)
    setIds([])
  }, [s.round, s.phase, me, s.guesses.length])
  const mine = me ? s.private?.[me]?.n : undefined

  if (s.kind === 'plusmoins') {
    const master = player(s.master!)
    return (
      <>
        <Prompt color={color} label="Plus ou moins">
          {master.name} cache un nombre entre 1 et 20
        </Prompt>
        {s.phase === 'pick' &&
          (can ? (
            <>
              <p className="font-semibold">Choisis ton nombre secret (+1 par essai raté des autres)</p>
              <Grid value={n} onChange={setN} />
              <BottomBar>
                <Button size="xl" disabled={n === null} onClick={() => act({ t: 'pick', n })}>
                  Cacher le {n ?? '…'}
                </Button>
              </BottomBar>
            </>
          ) : (
            <p className="rounded-2xl bg-muted/50 p-4 text-center">{master.name} choisit un nombre…</p>
          ))}
        {(s.phase === 'guess' || s.phase === 'result') && (
          <>
            {mine !== undefined && <p className="rounded-2xl bg-muted/50 p-3 text-center">Ton nombre secret : <b className="font-display text-2xl">{mine}</b></p>}
            <ul className="flex flex-col gap-2">
              {s.guesses.map((g, i) => (
                <li key={i} className="flex items-center gap-3 rounded-2xl bg-card px-3 py-2 animate-in fade-in slide-in-from-bottom-2">
                  <Avatar p={player(g.pid)} size={28} />
                  <span className="flex-1 font-medium">{player(g.pid).name}</span>
                  <span className="font-display text-2xl font-black">{g.v}</span>
                  <span className={cn('flex w-24 items-center justify-end gap-1 font-bold', g.hint === 'pile' ? 'text-success' : 'text-accent')}>
                    {g.hint === 'plus' && (<><ArrowUp className="size-4" /> C’est plus</>)}
                    {g.hint === 'moins' && (<><ArrowDown className="size-4" /> C’est moins</>)}
                    {g.hint === 'pile' && 'Pile poil !'}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
        {s.phase === 'guess' &&
          (can ? (
            <>
              <p className="font-semibold">À toi : entre {s.lo} et {s.hi}</p>
              <Grid lo={s.lo} hi={s.hi} value={n} onChange={setN} tried={s.guesses.map((g) => g.v)} />
              <BottomBar>
                <Button size="xl" disabled={n === null} onClick={() => act({ t: 'guess', v: n })}>
                  Proposer {n ?? ''}
                </Button>
              </BottomBar>
            </>
          ) : (
            <p className="rounded-2xl bg-muted/50 p-4 text-center">{s.guesser && player(s.guesser).name} réfléchit… (entre {s.lo} et {s.hi})</p>
          ))}
        {s.phase === 'result' && (
          <>
            <p className="flex flex-wrap items-center justify-center gap-2 text-center text-lg font-semibold">
              {s.winner ? (
                <>
                  {player(s.winner).name} trouve le {s.numbers[s.master!]} <Gain n={3} /> · {master.name} <Gain n={s.guesses.length - 1} />
                </>
              ) : (
                `Le nombre était ${s.numbers[s.master!] ?? '?'}`
              )}
            </p>
            <NextBar s={s} host={host} act={act} />
          </>
        )}
      </>
    )
  }

  const [theme, low, high] = s.theme ?? ['', '', '']
  return (
    <>
      <Prompt color={color} label="L’Échelle">
        {theme}
      </Prompt>
      <div className="grid grid-cols-2 gap-2 text-center text-sm">
        <p className="rounded-2xl bg-card p-3"><b className="block font-display text-2xl">1</b>{low}</p>
        <p className="rounded-2xl bg-card p-3"><b className="block font-display text-2xl">20</b>{high}</p>
      </div>

      {s.phase === 'see' &&
        (can ? (
          <>
            <section className="flex flex-col items-center gap-1 rounded-3xl p-6" style={{ background: color, color: '#0F0F23' }}>
              <p className="text-sm font-medium">Ton nombre secret</p>
              <p className="font-display text-7xl font-black">{mine}</p>
            </section>
            <p className="text-center text-muted-foreground">Trouve un exemple qui correspond à ton nombre sur ce thème. Ne le montre à personne !</p>
            <BottomBar>
              <Button size="xl" onClick={() => act({ t: 'ack' })}>
                C’est noté
              </Button>
            </BottomBar>
          </>
        ) : (
          mine !== undefined && <p className="rounded-2xl bg-muted/50 p-3 text-center">Ton nombre : <b className="font-display text-2xl">{mine}</b></p>
        ))}

      {s.phase === 'order' && (
        <>
          <p className="text-center">Chacun dit son exemple à voix haute. Puis rangez-vous du plus petit au plus grand !</p>
          {mine !== undefined && <p className="text-center text-sm text-muted-foreground">Rappel : ton nombre est {mine}</p>}
          {host ? (
            <>
              <TapOrder players={s.players} value={ids} onChange={setIds} labels={['1', '20']} />
              <BottomBar>
                <Button size="xl" disabled={ids.length !== s.players.length} onClick={() => act({ t: 'order', ids })}>
                  Vérifier l’ordre
                </Button>
              </BottomBar>
            </>
          ) : (
            <p className="rounded-2xl bg-muted/50 p-4 text-center">L’hôte saisit l’ordre décidé ensemble…</p>
          )}
        </>
      )}

      {s.phase === 'result' && (
        <>
          <ol className="flex flex-col gap-2">
            {s.ranking.map((id, i) => {
              const ok = i === 0 || s.numbers[s.ranking[i - 1]] < s.numbers[id]
              return (
                <li key={id} className={cn('flex items-center gap-3 rounded-2xl border-2 bg-card px-3 py-2', ok ? 'border-success' : 'border-destructive')}>
                  <Avatar p={player(id)} size={28} />
                  <span className="flex-1 font-medium">{player(id).name}</span>
                  <span className="font-display text-2xl font-black">{s.numbers[id]}</span>
                  {ok ? <Check className="size-5 text-success" aria-label="bien placé" /> : <X className="size-5 text-destructive" aria-label="mal placé" />}
                </li>
              )
            })}
          </ol>
          <p className="flex items-center justify-center gap-2 text-center text-lg font-black">{s.perfect ? (<>Ordre parfait ! Tout le monde <Gain n={2} /></>) : 'Raté, l’ordre n’est pas bon'}</p>
          <NextBar s={s} host={host} act={act} />
        </>
      )}
    </>
  )
}
