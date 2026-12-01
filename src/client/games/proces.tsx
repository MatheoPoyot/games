import { Gavel, Scale } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { S } from '@shared/games/proces.ts'
import { Avatar, BottomBar, Prompt } from '@/components/kit'
import { Gain, PlayerPicker, Timer } from '@/components/game-kit'
import { Button } from '@/components/ui/button'
import { NextBar, Sent } from './common'
import type { GameProps } from './types'

export default function Proces({ s, me, can, host, act, player, color }: GameProps<S>) {
  const [vote, setVote] = useState<string | null>(null)
  const [talking, setTalking] = useState(false)
  useEffect(() => {
    setVote(null)
    setTalking(false)
  }, [s.round, s.phase, me])
  const accused = s.accused ? player(s.accused) : null

  return (
    <>
      <Prompt color={color} label="Qui est coupable ?">{s.charge}</Prompt>

      {s.phase === 'vote' &&
        (can ? (
          <>
            <p className="font-semibold">Désigne l’accusé·e (pas toi !)</p>
            <PlayerPicker players={s.players.filter((p) => p.id !== me)} value={vote} onChange={setVote} />
            <BottomBar>
              <Button size="xl" disabled={!vote} onClick={() => act({ t: 'vote', vote })}>
                <Gavel /> Accuser
              </Button>
            </BottomBar>
          </>
        ) : (
          me && s.submitted.includes(me) && <Sent>Vote envoyé</Sent>
        ))}

      {s.phase !== 'vote' && accused && (
        <section className="flex flex-col items-center gap-2 rounded-3xl bg-card p-5 text-center">
          <p className="text-sm font-medium text-muted-foreground">À la barre</p>
          <Avatar p={accused} size={72} />
          <p className="font-display text-3xl font-black">{accused.name}</p>
          <p className="text-sm text-muted-foreground">
            {s.tally[accused.id] ?? 0} vote{(s.tally[accused.id] ?? 0) > 1 ? 's' : ''} · {s.majority.length ? `+1 pour ${s.majority.map((id) => player(id).name).join(', ')}` : 'personne ne l’avait désigné·e'}
          </p>
        </section>
      )}

      {s.phase === 'defense' && (
        <>
          <p className="text-center text-lg font-semibold">{accused?.name}, tu as 30 secondes pour plaider ta cause !</p>
          {talking ? <Timer seconds={30} /> : (
            <Button size="lg" variant="secondary" onClick={() => setTalking(true)}>
              Lancer le chrono
            </Button>
          )}
          <NextBar s={s} host={host} act={act} label="Passer au verdict" />
        </>
      )}

      {s.phase === 'verdict' &&
        (can ? (
          <>
            <p className="text-center font-semibold">Ton verdict pour {accused?.name} ?</p>
            <BottomBar>
              <div className="grid grid-cols-2 gap-2">
                <Button size="xl" variant="destructive" onClick={() => act({ t: 'verdict', guilty: true })}>
                  Coupable
                </Button>
                <Button size="xl" className="bg-success text-[#0F0F23] hover:bg-success/90" onClick={() => act({ t: 'verdict', guilty: false })}>
                  Acquitté·e
                </Button>
              </div>
            </BottomBar>
          </>
        ) : me === s.accused ? (
          <p className="rounded-2xl bg-muted/50 p-4 text-center">Le jury délibère…</p>
        ) : (
          me && s.submitted.includes(me) && <Sent>Verdict envoyé</Sent>
        ))}

      {s.phase === 'result' && (
        <>
          <section className={`flex flex-col items-center gap-2 rounded-3xl p-6 text-center ${s.acquitted ? 'bg-success/20' : 'bg-destructive/20'}`}>
            <Scale className="size-10" aria-hidden />
            <p className="font-display text-4xl font-black">{s.acquitted ? 'Acquitté·e !' : 'Coupable !'}</p>
            <p className="text-muted-foreground">
              {s.guilty} coupable · {s.innocent} innocent
            </p>
            {s.acquitted && <Gain n={3} />}
          </section>
          <NextBar s={s} host={host} act={act} />
        </>
      )}
    </>
  )
}
