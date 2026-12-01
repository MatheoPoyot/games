import { useEffect, useState } from 'react'
import type { S } from '@shared/games/classement.ts'
import { Avatar, BottomBar, Prompt } from '@/components/kit'
import { Choices, TapOrder } from '@/components/game-kit'
import { Button } from '@/components/ui/button'
import { NextBar, Sent } from './common'
import type { GameProps } from './types'

export default function Classement({ s, me, can, host, act, player, color }: GameProps<S>) {
  const [order, setOrder] = useState<string[]>([])
  const [pick, setPick] = useState<number | null>(null)
  useEffect(() => {
    setOrder([])
    setPick(null)
  }, [s.round, s.phase, me])
  const judge = player(s.judge)
  const rest = s.players.filter((p) => p.id !== s.judge)
  const question = me ? s.private?.[me]?.question : undefined

  return (
    <>
      <div className="flex items-center gap-3">
        <Avatar p={judge} size={44} />
        <p className="text-muted-foreground">
          Juge : <b className="text-foreground">{judge.name}</b>
        </p>
      </div>

      {s.phase === 'rank' &&
        (can ? (
          <>
            <Prompt color={color} label="Ta question secrète">{question}</Prompt>
            <TapOrder players={rest} value={order} onChange={setOrder} labels={['le plus', 'le moins']} />
            <BottomBar>
              <Button size="xl" disabled={order.length !== rest.length} onClick={() => act({ t: 'rank', ranking: order })}>
                Valider le classement
              </Button>
            </BottomBar>
          </>
        ) : (
          <p className="rounded-2xl bg-muted/50 p-4 text-center">{judge.name} classe tout le monde selon une question secrète…</p>
        ))}

      {s.phase !== 'rank' && (
        <section className="rounded-3xl bg-card p-4">
          <p className="mb-3 text-sm font-medium" style={{ color }}>
            Le classement de {judge.name}
          </p>
          <ol className="flex flex-col gap-2">
            {s.ranking.map((id, i) => (
              <li key={id} className="flex items-center gap-3">
                <span className="w-6 text-center font-display text-xl font-black">{i + 1}</span>
                <Avatar p={player(id)} size={28} />
                <span className="font-medium">{player(id).name}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {s.phase === 'guess' &&
        (can ? (
          <>
            <p className="font-semibold">Quelle était la question ?</p>
            <Choices items={s.options.map((o, i) => ({ value: i, label: o }))} value={pick} onChange={(v) => setPick(Number(v))} />
            <BottomBar>
              <Button size="xl" disabled={pick === null} onClick={() => act({ t: 'guess', pick })}>
                Valider
              </Button>
            </BottomBar>
          </>
        ) : me === s.judge ? (
          <p className="rounded-2xl bg-muted/50 p-4 text-center">Les autres cherchent ta question…</p>
        ) : (
          me && s.submitted.includes(me) && <Sent />
        ))}

      {s.phase === 'reveal' && s.answer !== null && (
        <>
          <ul className="flex flex-col gap-2">
            {s.options.map((o, i) => {
              const who = Object.entries(s.picks).filter(([, p]) => p === i).map(([id]) => player(id))
              return (
                <li key={o} className={`rounded-2xl border-2 p-3 ${i === s.answer ? 'border-success bg-success/15' : 'border-transparent bg-card opacity-70'}`}>
                  <p className="font-semibold">{o}</p>
                  {who.length > 0 && (
                    <p className="mt-1 flex flex-wrap gap-2 text-sm text-muted-foreground">
                      {who.map((p) => (
                        <span key={p.id} className="flex items-center gap-1">
                          <Avatar p={p} size={18} /> {p.name}
                        </span>
                      ))}
                    </p>
                  )}
                </li>
              )
            })}
          </ul>
          <p className="text-center text-sm text-muted-foreground">Bonne réponse : +1 pour toi et +1 pour {judge.name}</p>
          <NextBar s={s} host={host} act={act} />
        </>
      )}
    </>
  )
}
