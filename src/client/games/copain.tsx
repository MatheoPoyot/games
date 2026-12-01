import { Check } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { S } from '@shared/games/copain.ts'
import { Avatar, BottomBar, Prompt } from '@/components/kit'
import { Gain } from '@/components/game-kit'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { NextBar, Sent } from './common'
import type { GameProps } from './types'

export default function Copain({ s, me, can, host, act, player, color }: GameProps<S>) {
  const [txt, setTxt] = useState('')
  const [ok, setOk] = useState<string[]>([])
  useEffect(() => {
    setTxt('')
    setOk([])
  }, [s.round, s.phase, me])
  const target = player(s.target)
  const isTarget = me === s.target

  return (
    <>
      <div className="flex items-center gap-3">
        <Avatar p={target} size={44} />
        <p className="text-muted-foreground">
          On parle de <b className="text-foreground">{target.name}</b>
        </p>
      </div>
      <Prompt color={color}>{s.prompt}</Prompt>

      {s.phase === 'write' &&
        (can ? (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (txt.trim()) act({ t: 'write', text: txt })
            }}
          >
            <label htmlFor="cp" className="mb-2 block font-semibold">
              {isTarget ? 'Ta vraie réponse (secrète)' : `Ce que ${target.name} va répondre selon toi`}
            </label>
            <Input id="cp" autoFocus autoComplete="off" maxLength={80} value={txt} onChange={(e) => setTxt(e.target.value)} className="h-14 rounded-2xl text-lg" />
            <BottomBar>
              <Button size="xl" type="submit" disabled={!txt.trim()}>
                Valider
              </Button>
            </BottomBar>
          </form>
        ) : (
          me && s.submitted.includes(me) && <Sent />
        ))}

      {s.phase !== 'write' && (
        <section className="rounded-3xl p-5" style={{ background: color, color: '#0F0F23' }}>
          <p className="text-sm font-medium">La réponse de {target.name}</p>
          <p className="font-display text-3xl font-black break-words">{s.truth ?? '—'}</p>
        </section>
      )}

      {s.phase === 'judge' && (
        <>
          <p className="font-semibold">{can ? 'Touche les bonnes réponses (sois sympa !)' : `${target.name} valide les bonnes réponses…`}</p>
          <ul className="flex flex-col gap-2">
            {s.answers.map((a) => {
              const on = ok.includes(a.pid)
              return (
                <li key={a.pid}>
                  <button
                    disabled={!can}
                    aria-pressed={on}
                    onClick={() => setOk((x) => (on ? x.filter((y) => y !== a.pid) : [...x, a.pid]))}
                    className={cn('flex w-full items-center gap-3 rounded-2xl border-2 bg-card p-3 text-left disabled:cursor-default', on ? 'border-success bg-success/15' : 'border-transparent')}
                  >
                    <Avatar p={player(a.pid)} size={32} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs text-muted-foreground">{player(a.pid).name}</span>
                      <span className="block text-lg font-semibold break-words">{a.text}</span>
                    </span>
                    {on && <Check className="size-6 text-success" aria-hidden />}
                  </button>
                </li>
              )
            })}
          </ul>
          {can && (
            <BottomBar>
              <Button size="xl" onClick={() => act({ t: 'judge', correct: ok })}>
                Valider ({ok.length} bonne{ok.length > 1 ? 's' : ''} réponse{ok.length > 1 ? 's' : ''})
              </Button>
            </BottomBar>
          )}
        </>
      )}

      {s.phase === 'reveal' && (
        <>
          <ul className="flex flex-col gap-2">
            {s.answers.map((a) => (
              <li key={a.pid} className={cn('flex items-center gap-3 rounded-2xl border-2 bg-card p-3', s.correct.includes(a.pid) ? 'border-success' : 'border-transparent opacity-70')}>
                <Avatar p={player(a.pid)} size={32} />
                <span className="min-w-0 flex-1">
                  <span className="block text-xs text-muted-foreground">{player(a.pid).name}</span>
                  <span className="block font-semibold break-words">{a.text}</span>
                </span>
                <Gain n={s.correct.includes(a.pid) ? 1 : 0} />
              </li>
            ))}
          </ul>
          {s.correct.length > 0 && (
            <p className="flex items-center justify-center gap-2 font-semibold">
              {target.name} est bien connu·e <Gain n={1} />
            </p>
          )}
          <NextBar s={s} host={host} act={act} />
        </>
      )}
    </>
  )
}
