import { Merge } from 'lucide-react'
import { useEffect, useState } from 'react'
import { gains, type S } from '@shared/games/telepathie.ts'
import { Avatar, BottomBar, Prompt } from '@/components/kit'
import { Gain } from '@/components/game-kit'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { NextBar, Sent } from './common'
import type { GameProps } from './types'

export default function Telepathie({ s, me, can, host, act, player, color }: GameProps<S>) {
  const [text, setText] = useState('')
  const [sel, setSel] = useState<number[]>([])
  useEffect(() => {
    setText('')
    setSel([])
  }, [s.round, me, s.phase])

  if (s.phase === 'answer')
    return (
      <>
        <Prompt color={color} label="Thème">{s.prompt}</Prompt>
        {can ? (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (text.trim()) act({ t: 'answer', text })
            }}
          >
            <label htmlFor="tp" className="sr-only">Ta réponse</label>
            <Input id="tp" autoFocus autoComplete="off" maxLength={40} value={text} onChange={(e) => setText(e.target.value)} placeholder="Le premier mot qui te vient" className="h-14 rounded-2xl text-lg" />
            <BottomBar>
              <Button size="xl" type="submit" disabled={!text.trim()}>
                Valider
              </Button>
            </BottomBar>
          </form>
        ) : (
          me && s.submitted.includes(me) && <Sent />
        )}
      </>
    )

  const g = gains(s.groups)
  const toggle = (i: number) => setSel((x) => (x.includes(i) ? x.filter((y) => y !== i) : [...x, i].slice(-2)))
  return (
    <>
      <Prompt color={color} label="Thème">{s.prompt}</Prompt>
      {host && s.groups.length > 1 && <p className="text-sm text-muted-foreground">Deux réponses veulent dire la même chose ? Touche-les puis « C’est pareil ».</p>}
      <ul className="flex flex-col gap-2">
        {s.groups.map((gr, i) => (
          <li key={gr.label + i}>
            <button
              disabled={!host}
              onClick={() => toggle(i)}
              aria-pressed={sel.includes(i)}
              className={cn(
                'flex w-full items-center gap-3 rounded-2xl border-2 bg-card p-3 text-left animate-in fade-in slide-in-from-bottom-2 fill-mode-both disabled:cursor-default',
                sel.includes(i) ? 'border-foreground' : 'border-transparent',
              )}
              style={{ animationDelay: `${i * 80}ms` }}
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-display text-xl font-black">{gr.label}</span>
                <span className="mt-1 flex flex-wrap gap-1">
                  {gr.members.map((m) => (
                    <span key={m} className="flex items-center gap-1 text-sm text-muted-foreground">
                      <Avatar p={player(m)} size={20} /> {player(m).name}
                    </span>
                  ))}
                </span>
              </span>
              {gr.members.length > 1 ? <Gain n={g[gr.members[0]]} /> : <span className="text-sm text-muted-foreground">seul·e</span>}
            </button>
          </li>
        ))}
      </ul>
      {sel.length === 2 && (
        <Button
          size="lg"
          variant="secondary"
          onClick={() => {
            act({ t: 'merge', a: Math.min(...sel), b: Math.max(...sel) })
            setSel([])
          }}
        >
          <Merge /> C’est pareil
        </Button>
      )}
      <NextBar s={s} host={host} act={act} />
    </>
  )
}
