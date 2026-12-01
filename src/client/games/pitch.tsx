import { useEffect, useState } from 'react'
import type { S } from '@shared/games/pitch.ts'
import { Avatar, BottomBar, Prompt } from '@/components/kit'
import { Gain, PlayerPicker, Timer } from '@/components/game-kit'
import { Button } from '@/components/ui/button'
import { NextBar } from './common'
import type { GameProps } from './types'

export default function Pitch({ s, me, can, host, act, player, color }: GameProps<S>) {
  const [who, setWho] = useState<string | null>(null)
  const [running, setRunning] = useState(false)
  useEffect(() => {
    setWho(null)
    setRunning(false)
  }, [s.round, s.phase])
  const lead = player(s.lead)
  const title = me ? s.private?.[me]?.title : undefined
  const maison = s.kind === 'maison'

  return (
    <>
      <div className="flex items-center gap-3">
        <Avatar p={lead} size={44} />
        <p className="text-muted-foreground">
          {maison ? 'Narrateur' : 'Lecteur'} : <b className="text-foreground">{lead.name}</b> · {maison ? 'Pitch maison' : 'Pitch écrit'}
        </p>
      </div>

      {s.phase === 'play' && (
        <>
          {s.pitch && <Prompt color={color} label={can ? 'Lis ce pitch à voix haute' : 'Quel est ce film ?'}>{s.pitch}</Prompt>}
          {maison && (
            <Prompt color={color} label="Contrainte">
              {s.constraint}
            </Prompt>
          )}
          {can && title && (
            <section className="rounded-3xl p-4 text-center" style={{ background: color, color: '#0F0F23' }}>
              <p className="text-sm font-medium">{maison ? 'Fais deviner' : 'Réponse (ne la montre pas !)'}</p>
              <p className="font-display text-3xl font-black">{title}</p>
            </section>
          )}
          {maison && can && (running ? <Timer seconds={60} /> : <Button size="lg" variant="secondary" onClick={() => setRunning(true)}>Lancer les 60 secondes</Button>)}
          {can ? (
            <>
              <p className="font-semibold">Qui a trouvé en premier ?</p>
              <PlayerPicker players={s.players.filter((p) => p.id !== s.lead)} value={who} onChange={setWho} />
              <BottomBar>
                <div className="grid grid-cols-2 gap-2">
                  <Button size="xl" variant="secondary" onClick={() => act({ t: 'found', winner: null })}>
                    Personne
                  </Button>
                  <Button size="xl" disabled={!who} onClick={() => act({ t: 'found', winner: who })}>
                    Valider
                  </Button>
                </div>
              </BottomBar>
            </>
          ) : (
            <p className="rounded-2xl bg-muted/50 p-4 text-center">{maison ? `${lead.name} raconte… Criez vos réponses !` : 'Criez vos réponses !'}</p>
          )}
        </>
      )}

      {s.phase === 'result' && (
        <>
          {s.pitch && <Prompt color={color}>{s.pitch}</Prompt>}
          <section className="rounded-3xl p-5 text-center" style={{ background: color, color: '#0F0F23' }}>
            <p className="text-sm font-medium">C’était</p>
            <p className="font-display text-4xl font-black">{s.title}</p>
          </section>
          <p className="flex flex-wrap items-center justify-center gap-2 text-center text-lg font-semibold">
            {s.winner ? (
              <>
                {player(s.winner).name} a trouvé <Gain n={1} />
                {maison && (
                  <>
                    · {lead.name} <Gain n={1} />
                  </>
                )}
              </>
            ) : (
              'Personne n’a trouvé'
            )}
          </p>
          <NextBar s={s} host={host} act={act} />
        </>
      )}
    </>
  )
}
