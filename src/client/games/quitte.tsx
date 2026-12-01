import { Coins, Flame, HandCoins } from 'lucide-react'
import { MAX_STREAK, type S } from '@shared/games/quitte.ts'
import { TRIVIA_CATS } from '@shared/games/meta.ts'
import { Avatar, BottomBar, Prompt } from '@/components/kit'
import { Choices, Gain } from '@/components/game-kit'
import { Button } from '@/components/ui/button'
import { NextBar } from './common'
import type { GameProps } from './types'

const label = (c: string) => TRIVIA_CATS.find((x) => x.value === c)?.label ?? c
const LEVELS = ['', 'Facile', 'Moyen', 'Difficile']

export default function Quitte({ s, can, host, act, player, color }: GameProps<S>) {
  const p = player(s.player)
  const next = s.pot ? s.pot * 2 : 1
  return (
    <>
      <div className="flex items-center gap-3 rounded-2xl bg-card p-3">
        <Avatar p={p} size={44} />
        <div className="flex-1">
          <p className="font-semibold">Au tour de {p.name}</p>
          <p className="text-sm text-muted-foreground">
            Série : {s.streak} / {MAX_STREAK}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[13px] text-muted-foreground">Cagnotte</p>
          <p className="flex items-center gap-1 font-display text-3xl font-black" style={{ color }}>
            <Coins className="size-6" aria-hidden /> {s.pot}
          </p>
        </div>
      </div>

      {s.phase === 'cat' &&
        (can ? (
          <>
            <p className="text-lg font-semibold">Choisis ta catégorie</p>
            <div className="grid gap-3">
              {s.cats.map((c) => (
                <Button key={c} size="xl" variant="secondary" className="h-20 text-xl" onClick={() => act({ t: 'cat', cat: c })}>
                  {label(c)}
                </Button>
              ))}
            </div>
          </>
        ) : (
          <p className="rounded-2xl bg-muted/50 p-4 text-center">{p.name} choisit entre {s.cats.map(label).join(' et ')}…</p>
        ))}

      {s.q && s.phase !== 'cat' && (
        <>
          <Prompt color={color} label={`${label(s.cat!)} · ${LEVELS[s.q.level]}`}>{s.q.q}</Prompt>
          <Choices
            items={s.q.choices.map((c, i) => ({ value: i, label: c }))}
            value={s.picked}
            correct={s.answer ?? undefined}
            disabled={!can || s.phase !== 'question'}
            onChange={(i) => act({ t: 'answer', pick: i })}
          />
        </>
      )}

      {s.phase === 'decide' &&
        (can ? (
          <BottomBar>
            <p className="text-center font-semibold text-success">Bonne réponse ! Cagnotte : {s.pot}</p>
            <div className="grid grid-cols-2 gap-2">
              <Button size="xl" variant="secondary" onClick={() => act({ t: 'bank' })}>
                <HandCoins /> Encaisser {s.pot}
              </Button>
              <Button size="xl" onClick={() => act({ t: 'continue' })}>
                <Flame /> Doubler → {next}
              </Button>
            </div>
          </BottomBar>
        ) : (
          <p className="rounded-2xl bg-muted/50 p-4 text-center">Bonne réponse ! {p.name} hésite : encaisser ou doubler ?</p>
        ))}

      {s.phase === 'result' && (
        <>
          <p className="flex items-center justify-center gap-2 text-center text-xl font-black">
            {s.outcome === 'lost' && 'Raté ! La cagnotte est perdue.'}
            {s.outcome === 'banked' && `${p.name} encaisse`}
            {s.outcome === 'max' && `Série parfaite ! ${p.name} encaisse`}
            {s.outcome !== 'lost' && <Gain n={s.pot} />}
          </p>
          <NextBar s={s} host={host} act={act} label={s.round + 1 >= s.rounds ? undefined : 'Joueur suivant'} />
        </>
      )}
    </>
  )
}
