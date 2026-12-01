import { useEffect, useState } from 'react'
import type { S } from '@shared/games/miroir.ts'
import { Avatar, BottomBar, Prompt } from '@/components/kit'
import { Gain, PlayerPicker } from '@/components/game-kit'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { NextBar, Sent } from './common'
import type { GameProps } from './types'

export function NumberPick({ max, value, onChange, label }: { max: number; value: number | null; onChange(n: number): void; label: string }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 font-semibold">{label}</legend>
      <div className="flex flex-wrap gap-2" role="radiogroup">
        {Array.from({ length: max + 1 }, (_, n) => (
          <button
            key={n}
            role="radio"
            aria-checked={value === n}
            onClick={() => onChange(n)}
            className={cn('size-12 rounded-xl border-2 bg-card font-display text-xl font-black', value === n ? 'border-foreground bg-foreground/5' : 'border-transparent')}
          >
            {n}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

export default function Miroir({ s, me, can, host, act, player, color }: GameProps<S>) {
  const [vote, setVote] = useState<string | null>(null)
  const [guess, setGuess] = useState<number | null>(null)
  useEffect(() => {
    setVote(null)
    setGuess(null)
  }, [s.round, me])

  if (s.phase === 'vote')
    return (
      <>
        <Prompt color={color}>{s.prompt}</Prompt>
        {can ? (
          <>
            <p className="font-semibold">Ton vote (tu peux voter pour toi)</p>
            <PlayerPicker players={s.players} value={vote} onChange={setVote} />
            <NumberPick max={s.players.length} value={guess} onChange={setGuess} label="Combien de votes vas-tu recevoir ?" />
            <BottomBar>
              <Button size="xl" disabled={!vote || guess === null} onClick={() => act({ t: 'vote', vote, guess })}>
                Valider
              </Button>
            </BottomBar>
          </>
        ) : (
          me && s.submitted.includes(me) && <Sent>Vote envoyé</Sent>
        )}
      </>
    )

  return (
    <>
      <Prompt color={color}>{s.prompt}</Prompt>
      <ul className="flex flex-col gap-2">
        {s.results.map((r, i) => (
          <li key={r.pid} className="flex items-center gap-3 rounded-2xl bg-card px-3 py-2 animate-in fade-in slide-in-from-bottom-2 fill-mode-both" style={{ animationDelay: `${i * 80}ms` }}>
            <Avatar p={player(r.pid)} size={36} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{player(r.pid).name}</span>
              <span className="block text-xs text-muted-foreground">avait prédit {r.guess ?? '–'}</span>
            </span>
            <span className="font-display text-2xl font-black tabular-nums">{r.votes}</span>
            <span className="w-8 text-xs text-muted-foreground">vote{r.votes > 1 ? 's' : ''}</span>
            <Gain n={r.gain} />
          </li>
        ))}
      </ul>
      <NextBar s={s} host={host} act={act} />
    </>
  )
}
