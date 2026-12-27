import { Eye, EyeOff, HatGlasses, Send } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Role, S } from '@shared/games/intrus.ts'
import type { PlayerId } from '@shared/types.ts'
import { Avatar, BottomBar, PlayerTag, Prompt } from '@/components/kit'
import { Gain, PlayerPicker } from '@/components/game-kit'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { NextBar, Sent } from './common'
import type { GameProps } from './types'

const ROLE: Record<Role, string> = { civil: 'Civil', intrus: 'Intrus', sansmot: 'Sans-mot' }
type P = GameProps<S>

function Word({ word, color }: { word: string | null; color: string }) {
  return word === null ? (
    <Prompt color={color} label="Tu es le sans-mot">Tu n’as aucun mot. Écoute les autres et fais semblant !</Prompt>
  ) : (
    <Prompt color={color} label="Ton mot">{word}</Prompt>
  )
}

function RoleTag({ role }: { role: Role }) {
  return (
    <span className={cn('shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-sm font-semibold', role === 'civil' ? 'bg-muted' : 'bg-destructive/20')}>{ROLE[role]}</span>
  )
}

/** Forgot your word? Hidden again on every new turn. */
function Peek({ s, me, local, color, player }: P) {
  const [open, setOpen] = useState(false)
  const [who, setWho] = useState<PlayerId | null>(null)
  const [show, setShow] = useState(false)
  const close = () => {
    setOpen(false)
    setWho(null)
    setShow(false)
  }
  useEffect(close, [s.phase, s.turn, s.round])
  const id = local ? who : me
  if (!open)
    return (
      <Button variant="secondary" size="lg" className="self-center" onClick={() => setOpen(true)}>
        <Eye /> {local ? 'J’ai oublié mon mot' : 'Revoir mon mot'}
      </Button>
    )
  return (
    <section className="flex flex-col gap-3">
      {local && !show && (
        <>
          <p className="font-semibold">Qui veut revoir son mot ?</p>
          <PlayerPicker players={s.alive.map(player)} value={who} onChange={setWho} />
          {who && (
            <Button size="lg" onClick={() => setShow(true)}>
              Je suis {player(who).name}, je suis seul·e à regarder
            </Button>
          )}
        </>
      )}
      {id && s.private?.[id] && (!local || show) && <Word word={s.private[id].word} color={color} />}
      <Button variant="secondary" size="lg" className="self-center" onClick={close}>
        <EyeOff /> Cacher
      </Button>
    </section>
  )
}

/** Speaking order with the written clues; during a vote, `targets` are tapped right there. */
function Clues({ s, player, targets = [], value, onChange }: P & { targets?: PlayerId[]; value?: PlayerId | null; onChange?(id: PlayerId): void }) {
  const speaking = s.phase === 'clue' && s.written ? s.alive.find((id) => !s.submitted.includes(id)) : null
  // eliminated players stay listed while their clues can still help
  const ids = [...s.alive, ...(s.written ? s.out.map((o) => o.pid) : [])]
  return (
    <ol className="flex flex-col gap-2">
      {ids.map((id, i) => {
        const out = s.out.find((o) => o.pid === id)
        const clues = s.clues.filter((c) => c.pid === id)
        const row = cn(
          'flex min-h-12 w-full items-center gap-3 rounded-2xl border-2 bg-card px-3 py-2 text-left transition-colors',
          speaking === id || value === id ? 'border-foreground' : 'border-transparent',
          (out || (onChange && !targets.includes(id))) && 'opacity-60',
        )
        const content = (
          <>
            <span className="w-5 shrink-0 text-center font-display font-black text-muted-foreground">{out ? '×' : i + 1}</span>
            <span className="flex max-w-1/2 min-w-0">
              <PlayerTag p={player(id)} />
            </span>
            <span className="min-w-0 flex-1 text-right font-semibold break-words">
              {clues.map((c) => c.text).join(' · ') || (speaking === id && <span className="font-normal text-muted-foreground">écrit…</span>)}
            </span>
          </>
        )
        return (
          <li key={id}>
            {onChange && targets.includes(id) ? (
              <button aria-pressed={value === id} onClick={() => onChange(id)} className={row}>
                {content}
              </button>
            ) : (
              <div className={row}>{content}</div>
            )}
          </li>
        )
      })}
    </ol>
  )
}

export default function Intrus(props: P) {
  const { s, me, can, host, local, act, player, color } = props
  const [text, setText] = useState('')
  const [vote, setVote] = useState<PlayerId | null>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    setText('')
    setVote(null)
    setSeen(false)
  }, [s.round, s.turn, s.phase, s.runoff.length, me])

  const last = s.out.at(-1)
  const total = [s.intrus && `${s.intrus} intrus`, s.blanks && '1 sans-mot'].filter(Boolean).join(' et ')
  const found = s.out.filter((o) => o.role !== 'civil').length
  const status = (
    <p className="text-center text-sm text-muted-foreground">
      {total} dans la partie{s.out.length > 0 && ` · ${found} démasqué${found > 1 ? 's' : ''}`}
    </p>
  )
  const dead = !local && !!me && !s.alive.includes(me)

  if (s.phase === 'word') {
    if (!can || !me) return me && s.submitted.includes(me) ? <Sent>Mot vu. On attend les autres…</Sent> : null
    // on a single phone, "Passe le téléphone à…" already hid the screen
    const visible = local || seen
    return (
      <>
        {visible ? <Word word={s.private[me].word} color={color} /> : <Prompt color={color} label="Ton mot">Cache bien ton écran…</Prompt>}
        {visible && <p className="text-center text-muted-foreground">Retiens-le bien, et ne le montre à personne.</p>}
        <BottomBar>
          {visible ? (
            <Button size="xl" onClick={() => act({ t: 'seen' })}>
              J’ai vu mon mot
            </Button>
          ) : (
            <Button size="xl" onClick={() => setSeen(true)}>
              <Eye /> Voir mon mot
            </Button>
          )}
        </BottomBar>
      </>
    )
  }

  if (s.phase === 'clue')
    return (
      <>
        <Prompt color={color} label={`Tour ${s.turn}`}>
          {s.written ? (can ? 'À toi : donne un indice' : 'Chacun écrit un indice') : `${player(s.alive[0]).name} commence : un indice chacun`}
        </Prompt>
        {status}
        <Clues {...props} />
        <Peek {...props} />
        {!s.written ? (
          <NextBar s={s} host={host} act={act} label="Passer au vote" />
        ) : (
          can && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (text.trim()) act({ t: 'clue', text })
              }}
            >
              <BottomBar>
                <div className="flex gap-2">
                  <Input aria-label="Ton indice" autoFocus autoComplete="off" maxLength={40} value={text} onChange={(e) => setText(e.target.value)} placeholder="Ton indice" className="h-14 flex-1 rounded-2xl bg-card text-lg" />
                  <Button size="xl" type="submit" className="h-14" disabled={!text.trim()}>
                    <Send /> Envoyer
                  </Button>
                </div>
              </BottomBar>
            </form>
          )
        )}
      </>
    )

  if (s.phase === 'vote') {
    const targets = (s.runoff.length ? s.runoff : s.alive).filter((id) => id !== me)
    return (
      <>
        <Prompt color={color} label={s.runoff.length ? 'Égalité : on revote' : 'Vote'}>{local ? 'À trois, tout le monde pointe un suspect du doigt !' : 'Qui est l’intrus ?'}</Prompt>
        {status}
        {s.written && <Clues {...props} {...(can && { targets, value: vote, onChange: setVote })} />}
        {local || can ? (
          <>
            {local && <p className="font-semibold">Qui est le plus désigné ?</p>}
            {!s.written && <PlayerPicker players={targets.map(player)} value={vote} onChange={setVote} />}
            <BottomBar>
              <Button size="xl" disabled={!vote} onClick={() => act(local ? { t: 'eject', pid: vote } : { t: 'vote', vote })}>
                {local ? 'Éliminer' : 'Voter'}
              </Button>
            </BottomBar>
          </>
        ) : dead ? (
          <p className="rounded-2xl bg-muted/50 p-4 text-center">Tu es éliminé·e : regarde les autres voter.</p>
        ) : (
          <Sent>Vote envoyé</Sent>
        )}
        <Peek {...props} />
      </>
    )
  }

  const outCard = last && (
    <section className={cn('flex flex-col items-center gap-2 rounded-3xl p-5 text-center', last.role === 'civil' ? 'bg-card' : 'bg-success/20')}>
      <Avatar p={player(last.pid)} size={72} />
      <p className="font-display text-3xl font-black">{player(last.pid).name}</p>
      <p className="text-lg">
        {last.role === 'civil' ? 'était un civil…' : last.role === 'intrus' ? 'était un intrus !' : 'n’avait pas de mot !'}
      </p>
      {!local && (s.tally[last.pid] ?? 0) > 0 && (
        <p className="text-sm text-muted-foreground">
          {s.tally[last.pid]} vote{s.tally[last.pid] > 1 ? 's' : ''}
        </p>
      )}
      {last.role === 'sansmot' && s.guess && (
        <p className="font-semibold">
          Sa réponse : « {s.guess.text} »{s.guess.ok ? ', bien vu !' : ', raté !'}
        </p>
      )}
    </section>
  )

  if (s.phase === 'guess')
    return (
      <>
        {outCard}
        {can ? (
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault()
              if (text.trim()) act({ t: 'guess', text })
            }}
          >
            <label htmlFor="ig" className="text-center text-lg font-semibold">
              {player(me!).name}, dernière chance : quel est le mot des civils ?
            </label>
            <Input id="ig" autoFocus autoComplete="off" maxLength={40} value={text} onChange={(e) => setText(e.target.value)} placeholder="Le mot des civils" className="h-14 rounded-2xl text-lg" />
            <BottomBar>
              <Button size="xl" type="submit" disabled={!text.trim()}>
                Tenter ma chance
              </Button>
            </BottomBar>
          </form>
        ) : (
          <p className="text-center text-muted-foreground">Dernière chance : deviner le mot des civils…</p>
        )}
      </>
    )

  if (s.phase === 'out')
    return (
      <>
        {outCard}
        {status}
        <p className="text-center text-muted-foreground">La partie continue : il reste {s.alive.length} joueurs.</p>
        <NextBar s={s} host={host} act={act} label="Nouveau tour d’indices" />
      </>
    )

  return (
    <>
      <section className="flex flex-col items-center gap-2 rounded-3xl bg-card p-5 text-center">
        <HatGlasses className="size-10" aria-hidden />
        <p className="font-display text-3xl font-black text-balance">
          {s.winner === 'civil' ? 'Les civils gagnent !' : s.winner === 'sansmot' ? 'Le sans-mot gagne !' : 'Les infiltrés gagnent !'}
        </p>
        <div className="mt-2 grid w-full grid-cols-2 gap-2">
          {(['civil', 'intrus'] as const).map((r) => (
            <div key={r} className="rounded-2xl bg-muted/60 p-3">
              <p className="text-sm text-muted-foreground">{r === 'civil' ? 'Mot des civils' : 'Mot de l’intrus'}</p>
              <p className="font-display text-lg font-black hyphens-auto">{s.words?.[r]}</p>
            </div>
          ))}
        </div>
        {last?.role === 'sansmot' && s.guess && (
          <p className="text-sm text-muted-foreground">
            {player(last.pid).name} a proposé « {s.guess.text} »
          </p>
        )}
      </section>
      <ul className="flex flex-col gap-2">
        {s.players.map((p) => (
          <li key={p.id} className={cn('flex min-h-12 items-center gap-2 rounded-2xl bg-card px-3 py-2', !s.alive.includes(p.id) && 'opacity-70')}>
            <span className="min-w-0 flex-1">
              <PlayerTag p={p} />
            </span>
            <Gain n={s.gains[p.id] ?? 0} />
            {s.roles && <RoleTag role={s.roles[p.id]} />}
          </li>
        ))}
      </ul>
      <NextBar s={s} host={host} act={act} />
    </>
  )
}
