import { Eye, Minus, Moon, Plus, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ROLE, ROLES, STEPS, suggest, type Role, type RoleId, type StepId } from '@shared/content/loup.ts'
import { holders, type H, type Mine, type S, type Winner } from '@shared/games/loup.ts'
import type { Player, PlayerId } from '@shared/types.ts'
import { Avatar, BottomBar, Prompt, Section } from '@/components/kit'
import { Choices, PlayerPicker, TapOrder, Timer } from '@/components/game-kit'
import { Button } from '@/components/ui/button'
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/ui/drawer'
import { buzz } from '@/lib/device'
import { isMuted } from '@/lib/sound'
import { cn } from '@/lib/utils'
import { NextBar, Sent } from './common'
import { Card3D, preloadCard, RevealCard } from './loup-3d'
import { CAMP_COLOR, RoleCard } from './loup-card'
import type { GameProps } from './types'

type P = GameProps<S>
type Act = P['act']
const WIN: Record<Winner, string> = {
  village: 'Le village a gagné !',
  loups: 'Les loups-garous ont gagné !',
  amoureux: 'Les amoureux ont gagné !',
  personne: 'Personne n’a survécu…',
}
const sum = (c: Partial<Record<RoleId, number>>) => Object.values(c).reduce((a, b) => a + b, 0)

function speak(text: string) {
  if (isMuted() || typeof speechSynthesis === 'undefined') return
  const u = new SpeechSynthesisUtterance(text.replace(/[\p{Extended_Pictographic}‍️]/gu, '').trim())
  u.lang = 'fr-FR'
  const v = speechSynthesis.getVoices().find((x) => x.lang.startsWith('fr'))
  if (v) u.voice = v
  speechSynthesis.speak(u)
}

/** The narrator's phone reads the script aloud. */
function useNarration(s: S, on: boolean) {
  const prev = useRef('')
  useEffect(() => {
    const key = `${s.phase}-${s.night}-${s.at}`
    const was = prev.current
    prev.current = key
    if (!on || was === key) return
    const lines: string[] = []
    if (s.phase === 'night') {
      if (!was.startsWith('night')) lines.push('La nuit tombe sur le village. Tout le monde ferme les yeux.')
      const st = STEPS.find((x) => x.id === s.at)
      if (st) lines.push(st.say)
    }
    if (s.phase === 'dawn') lines.push('Le village se réveille.', ...s.news)
    if (s.phase === 'vote') lines.push(s.second ? 'Second vote, tout de suite !' : 'Place au vote.')
    if (s.phase === 'verdict') lines.push(...s.news)
    if (s.phase === 'end' && s.winner) lines.push(WIN[s.winner])
    lines.forEach(speak)
  }, [on, s.phase, s.night, s.at, s.news, s.second, s.winner])
}

export default function Loup(p: P) {
  const { s, me, local, host } = p
  const mjDevice = s.mj === 'phone' ? local : !!me && me === s.mj
  const mine: Mine | undefined = s.private?.[me ?? '']
  const all: H | undefined = mjDevice ? s.private?.[s.mj!]?.all : mine?.all
  useNarration(s, s.narrator === 'mj' ? mjDevice : host)
  // Deaths since the night or the vote began: their cards turn over in front of everyone.
  const mark = useRef(s.dead.length)
  useEffect(() => {
    if (['night', 'vote', 'debate'].includes(s.phase)) mark.current = s.dead.length
  }, [s.phase, s.dead.length])
  const recent = ['dawn', 'wait', 'verdict'].includes(s.phase) ? s.dead.slice(mark.current) : []

  if (s.phase === 'compo') return <Compo {...p} />
  if (s.phase === 'deal') return <Deal {...p} mine={mine} />
  return (
    <>
      {recent.length > 0 && (
        <div className="flex flex-wrap justify-center gap-3">
          {recent.map((d, i) => (
            <figure key={d.id} className="flex flex-col items-center gap-1">
              <RevealCard role={d.role} delay={600 + i * 700} className={recent.length > 1 ? 'w-36' : 'w-48'} />
              <figcaption className="font-semibold text-muted-foreground">{p.player(d.id).name}</figcaption>
            </figure>
          ))}
        </div>
      )}
      <PhaseView {...p} mine={mine} all={all} mjDevice={mjDevice} />
      {mine?.role && !mjDevice && s.phase !== 'end' && <MyCard mine={mine} player={p.player} />}
      <Village s={s} all={all} player={p.player} />
      {all && s.phase !== 'end' && <Log all={all} />}
    </>
  )
}

// ---------- Composition ----------

function Compo({ s, me, host, local, act, player }: P) {
  const ids = s.players.map((x) => x.id).filter((id) => !(s.narrator === 'mj' && !local && id === me))
  const need = ids.length
  const [counts, setCounts] = useState(s.counts)
  const [order, setOrder] = useState<PlayerId[]>([])
  const [open, setOpen] = useState<Role | null>(null)
  if (!host) return <Prompt label="Préparation">L’hôte choisit les cartes et l’ordre de la table…</Prompt>

  const total = sum(counts)
  const bump = (r: Role, d: number) => {
    const k = r.group ?? 1
    const n = Math.min(r.max, Math.max(0, (counts[r.id] ?? 0) + d * k))
    setCounts({ ...counts, [r.id]: n })
  }
  const circle = [...order, ...ids.filter((id) => !order.includes(id))]
  return (
    <>
      <Prompt label="Les cartes">
        {total} / {need} cartes
      </Prompt>
      {(['base', 'avance'] as const).map((set) => (
        <Section key={set} title={set === 'base' ? 'Rôles de base' : 'Rôles avancés'}>
          <div className="grid grid-cols-3 gap-2">
            {ROLES.filter((r) => r.set === set).map((r) => {
              const n = counts[r.id] ?? 0
              return (
                <div key={r.id} className={cn('flex flex-col items-center gap-1 rounded-2xl bg-card p-2 transition-opacity', !n && 'opacity-60')}>
                  <RoleCard role={r.id} size="sm" onClick={() => setOpen(r)} label={`${r.name} : voir la carte`} />
                  <span className="line-clamp-1 text-center text-xs font-semibold">{r.name}</span>
                  <div className="flex items-center gap-1">
                    <Button size="icon-sm" variant="secondary" aria-label={`Retirer ${r.name}`} disabled={!n} onClick={() => bump(r, -1)}>
                      <Minus />
                    </Button>
                    <span className="w-6 text-center font-display font-black tabular-nums">{n}</span>
                    <Button size="icon-sm" variant="secondary" aria-label={`Ajouter ${r.name}`} disabled={n >= r.max} onClick={() => bump(r, 1)}>
                      <Plus />
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        </Section>
      ))}
      <Section title="Autour de la table">
        <p className="text-sm text-muted-foreground">
          Touche les joueurs dans l’ordre où ils sont assis, en tournant vers la gauche. Sert au renard, au montreur d’ours et au chevalier. Les joueurs non touchés gardent l’ordre actuel.
        </p>
        <TapOrder players={ids.map(player)} value={order} onChange={setOrder} />
      </Section>
      <BottomBar>
        <Button size="lg" variant="secondary" onClick={() => setCounts(suggest(need))}>
          <Sparkles /> Suggérer pour {need} joueurs
        </Button>
        <Button size="xl" disabled={total !== need} onClick={() => act({ t: 'next', counts, circle })}>
          {total === need ? 'Distribuer les cartes' : `${total} cartes pour ${need} joueurs`}
        </Button>
      </BottomBar>
      <Drawer open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        <DrawerContent>
          {open && (
            <div className="mx-auto flex w-full max-w-md flex-col items-center gap-4 px-4 pb-8">
              <DrawerHeader className="px-0 text-center">
                <DrawerTitle className="text-2xl font-black">{open.name}</DrawerTitle>
                <DrawerDescription style={{ color: CAMP_COLOR[open.camp] }}>{open.camp === 'loups' ? 'Camp des loups' : 'Camp du village'}</DrawerDescription>
              </DrawerHeader>
              <Card3D role={open.id} />
              <p className="text-center text-lg">{open.text}</p>
            </div>
          )}
        </DrawerContent>
      </Drawer>
    </>
  )
}

// ---------- Distribution ----------

function Deal({ s, me, act, mine, player }: P & { mine?: Mine }) {
  const [flip, setFlip] = useState(false)
  useEffect(() => setFlip(false), [me])
  useEffect(() => {
    if (mine?.role) preloadCard(mine.role)
  }, [mine?.role])
  if (!me || !mine?.role) return <Prompt label="Distribution">Chacun découvre sa carte en secret…</Prompt>
  if (s.seen.includes(me)) return <Sent>Carte vue. On attend les autres…</Sent>
  return (
    <>
      <p className="text-center text-muted-foreground">{flip ? 'Ta carte' : 'Cache l’écran, puis touche la carte pour la retourner'}</p>
      <div className="flex justify-center">
        <Card3D key={me} role={mine.role} flipped={flip} intro onClick={() => setFlip(true)} label={flip ? undefined : 'Retourner ma carte'} />
      </div>
      {flip && (
        <>
          <RoleInfo mine={mine} player={player} me={me} />
          <BottomBar>
            <Button size="xl" onClick={() => act({ t: 'seen' })}>
              J’ai vu ma carte
            </Button>
          </BottomBar>
        </>
      )}
    </>
  )
}

function RoleInfo({ mine, player, me }: { mine: Mine; player: P['player']; me: PlayerId | null }) {
  const names = (ids: PlayerId[]) => ids.filter((id) => id !== me).map((id) => player(id).name).join(', ')
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-card p-4">
      {mine.role && <p className="text-lg">{ROLE[mine.role].text}</p>}
      {mine.wolves && mine.wolves.length > 1 && <p className="font-semibold text-destructive">🐺 Ta meute : {names(mine.wolves)}</p>}
      {mine.kin && mine.kin.length > 0 && <p className="font-semibold">👪 Ta famille : {names(mine.kin)}</p>}
      {mine.lover && <p className="font-semibold text-pink-300">💘 Ton amour : {player(mine.lover).name}</p>}
      {mine.notes.map((n, i) => (
        <p key={i} className="text-sm text-muted-foreground">
          {n.text}
        </p>
      ))}
    </div>
  )
}

/** Hold to peek at your own card. */
function MyCard({ mine, player }: { mine: Mine; player: P['player'] }) {
  const [show, setShow] = useState(false)
  return (
    <section className="flex flex-col items-center gap-3">
      <Button
        variant="secondary"
        size="lg"
        className="select-none"
        onPointerDown={() => setShow(true)}
        onPointerUp={() => setShow(false)}
        onPointerLeave={() => setShow(false)}
        onContextMenu={(e) => e.preventDefault()}
      >
        <Eye /> Maintenir pour voir ma carte
      </Button>
      {show && (
        <>
          <Card3D role={mine.role!} className="w-44" />
          <RoleInfo mine={mine} player={player} me={null} />
        </>
      )}
    </section>
  )
}

// ---------- Phases ----------

function News({ s }: { s: S }) {
  if (!s.news.length) return null
  return (
    <ul className="flex flex-col gap-2 rounded-3xl bg-card p-4" aria-live="polite">
      {s.news.map((n, i) => (
        <li key={i} className="text-lg font-semibold animate-in fade-in slide-in-from-bottom-1 fill-mode-both" style={{ animationDelay: `${i * 400}ms` }}>
          {n}
        </li>
      ))}
    </ul>
  )
}

function PhaseView(p: P & { mine?: Mine; all?: H; mjDevice: boolean }) {
  const { s, me, can, host, act, player, mine, all, mjDevice } = p
  const alive = s.players.filter((x) => s.alive.includes(x.id))
  const name = (id: PlayerId) => player(id).name
  const spectator = !!mine?.all && !mjDevice

  switch (s.phase) {
    case 'night': {
      const st = STEPS.find((x) => x.id === s.at)
      if (mjDevice && all && st) {
        const hs = holders({ ...s, hidden: all }, st.id)
        return (
          <>
            <Prompt label={`Nuit ${s.night} · à lire`}>{st.say}</Prompt>
            <p className="text-sm text-muted-foreground">Réveillé : {hs.map(name).join(', ')}</p>
            <StepUI key={st.id} step={st.id} s={s} self={hs[0]} view={{ victim: all.n.victim, potions: all.potions, guardLast: all.guardLast, extra: all.extra, wolfVotes: {}, wolves: all.wolves }} act={act} player={player} mj />
            {all.log.length > 0 && <p className="text-center text-sm text-muted-foreground">Dernière action : {all.log.at(-1)}</p>}
          </>
        )
      }
      if (mine?.act && me)
        return <StepUI key={mine.act} step={mine.act} s={s} self={me} view={{ ...mine, wolves: mine.wolves ?? [] }} act={act} player={player} />
      const fresh = mine?.notes.filter((n) => n.night === s.night) ?? []
      return (
        <>
          <section className="flex flex-col items-center gap-3 rounded-3xl bg-[#0b0b1e] p-8 text-center">
            <Moon className="size-14 text-amber-200" aria-hidden />
            <p className="font-display text-3xl font-black">Nuit {s.night}</p>
            <p className="text-muted-foreground">{spectator && st ? st.say : 'Ferme les yeux. Ton téléphone vibrera si c’est ton tour.'}</p>
          </section>
          {fresh.map((n, i) => (
            <div key={i} className="flex flex-col items-center gap-2 rounded-2xl bg-card p-4 text-center">
              {n.role && <RevealCard role={n.role} className="w-40" />}
              <p className="font-semibold">{n.text}</p>
            </div>
          ))}
          {host && (
            <Button variant="ghost" className="self-center text-muted-foreground" onClick={() => act({ t: 'force' })}>
              Quelqu’un bloque ? Passer cette étape
            </Button>
          )}
        </>
      )
    }
    case 'dawn':
      return (
        <>
          <Prompt label={`Jour ${s.night}`}>Le village se réveille…</Prompt>
          <News s={s} />
          <NextBar s={s} host={host} act={act} label="Commencer la journée" />
        </>
      )
    case 'wait': {
      const w = s.wait[0]
      const turn = mjDevice || (s.narrator === 'app' && me === w.who)
      const label = { hunter: `🏹 ${name(w.who)}, le chasseur, emporte quelqu’un avec lui.`, heir: `🎖️ ${name(w.who)} désigne le nouveau capitaine.`, bouc: `🐐 ${name(w.who)} choisit qui votera demain.` }[w.k]
      return (
        <>
          <News s={s} />
          <Prompt label="En attente">{label}</Prompt>
          {turn &&
            (w.k === 'bouc' ? (
              <Multi players={alive} onDone={(voters) => act({ t: 'bouc', voters })} label="Valider les votants" />
            ) : (
              <PickOne players={alive.filter((x) => w.k !== 'hunter' || x.id !== w.who)} onPick={(target) => act({ t: w.k === 'hunter' ? 'shoot' : 'heir', target })} label={w.k === 'hunter' ? 'Tirer' : 'Nommer'} />
            ))}
        </>
      )
    }
    case 'captain':
      return (
        <>
          <News s={s} />
          <Prompt label="Élection">Qui sera le capitaine du village ?</Prompt>
          {mjDevice || can ? <PickOne players={alive} onPick={(target) => act({ t: 'cvote', target })} label={mjDevice ? 'Élire' : 'Voter'} /> : me && s.voted.includes(me) && <Sent>Vote envoyé</Sent>}
        </>
      )
    case 'debate':
      return (
        <>
          <News s={s} />
          <Prompt label={`Jour ${s.night}`}>Débattez : qui sont les loups ?</Prompt>
          {s.until > 0 && <Timer key={s.until} seconds={Math.max(1, Math.round((s.until - Date.now()) / 1000))} />}
          <NextBar s={s} host={host} act={act} label="Passer au vote" />
        </>
      )
    case 'vote': {
      const info = [
        s.raven && `🐦‍⬛ ${name(s.raven)} a déjà 2 voix contre lui ou elle.`,
        s.idiot && `🤪 ${name(s.idiot)} ne vote plus.`,
        s.voters && `🐐 Seuls ${s.voters.map(name).join(', ')} votent.`,
        s.captain && s.alive.includes(s.captain) && `🎖️ La voix de ${name(s.captain)} compte double.`,
      ].filter(Boolean)
      const judge = (mjDevice ? all && s.alive.some((id) => all.role[id] === 'juge') && !all.judgeUsed && !all.lost : mine?.judge) && !s.second
      return (
        <>
          <Prompt label={s.second ? 'Second vote' : 'Vote'}>Qui le village élimine-t-il ?</Prompt>
          {info.map((t) => (
            <p key={t as string} className="text-sm text-muted-foreground">
              {t}
            </p>
          ))}
          {mjDevice ? (
            <>
              <PickOne players={alive} onPick={(target) => act({ t: 'eliminate', target })} label="Éliminer" />
              <div className="grid grid-cols-2 gap-2">
                <Button size="lg" variant="secondary" onClick={() => act({ t: 'eliminate', target: 'tie' })}>
                  Égalité
                </Button>
                <Button size="lg" variant="secondary" onClick={() => act({ t: 'eliminate', target: null })}>
                  Personne
                </Button>
              </div>
            </>
          ) : can ? (
            <PickOne players={alive.filter((x) => x.id !== me)} onPick={(target) => act({ t: 'vote', target })} label="Voter" />
          ) : (
            me && s.voted.includes(me) && <Sent>Vote envoyé</Sent>
          )}
          {judge && (
            <Button variant="ghost" onClick={() => act({ t: 'judge' })}>
              ⚖️ Juge : exiger un second vote après celui-ci
            </Button>
          )}
        </>
      )
    }
    case 'servante':
      return (
        <>
          <Prompt label="Élimination">{name(s.out!)} va être éliminé·e…</Prompt>
          {mjDevice || mine?.servante ? (
            <>
              <p className="text-center">🧹 Servante dévouée : prendre en secret le rôle de {name(s.out!)} ?</p>
              <div className="grid grid-cols-2 gap-2">
                <Button size="xl" onClick={() => act({ t: 'servante', take: true })}>
                  Oui
                </Button>
                <Button size="xl" variant="secondary" onClick={() => act({ t: 'servante', take: false })}>
                  Non
                </Button>
              </div>
            </>
          ) : (
            <p className="text-center text-muted-foreground">Un instant…</p>
          )}
        </>
      )
    case 'tiebreak':
      return (
        <>
          <Prompt label="Égalité">Le capitaine départage : {s.tied.map(name).join(' ou ')} ?</Prompt>
          {(mjDevice || me === s.captain) && <PickOne players={s.tied.map(player)} onPick={(target) => act({ t: 'tiebreak', target })} label="Éliminer" />}
        </>
      )
    case 'verdict':
      return (
        <>
          {s.ballots && (
            <ul className="flex flex-col gap-1 rounded-2xl bg-card p-4 text-sm">
              {Object.entries(s.ballots).map(([v, t]) => (
                <li key={v}>
                  {name(v)} → <b>{name(t)}</b>
                </li>
              ))}
            </ul>
          )}
          <News s={s} />
          <NextBar s={s} host={host} act={act} label={s.then === 'vote' ? 'Second vote' : 'La nuit tombe'} />
        </>
      )
    case 'end':
      return (
        <>
          <Prompt label="Fin de la partie">{WIN[s.winner!]}</Prompt>
          <News s={s} />
          <div className="grid grid-cols-3 gap-3">
            {s.players
              .filter((x) => s.reveal?.[x.id])
              .map((x, i) => (
                <div key={x.id} className="flex flex-col items-center gap-1">
                  <Flip delay={i * 150} role={s.reveal![x.id]} />
                  <span className={cn('max-w-full truncate text-sm font-semibold', !s.alive.includes(x.id) && 'text-muted-foreground line-through')}>{x.name}</span>
                </div>
              ))}
          </div>
          <NextBar s={s} host={host} act={act} label="Voir les points" />
        </>
      )
  }
  return null
}

/** Card that turns over after a delay (end of game). */
function Flip({ role, delay }: { role: RoleId; delay: number }) {
  const [on, setOn] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setOn(true), delay)
    return () => clearTimeout(t)
  }, [delay])
  return <RoleCard role={role} flipped={on} size="sm" />
}

/** Pick a player, then confirm. */
function PickOne({ players, onPick, label, extra }: { players: Player[]; onPick(id: PlayerId): void; label: string; extra?: ReactNode }) {
  const [v, setV] = useState<PlayerId | null>(null)
  return (
    <>
      <PlayerPicker players={players} value={v} onChange={setV} />
      {extra}
      <BottomBar>
        <Button size="xl" disabled={!v} onClick={() => v && onPick(v)}>
          {label}
        </Button>
      </BottomBar>
    </>
  )
}

/** Several players (order ignored). */
function Multi({ players, onDone, label, max }: { players: Player[]; onDone(ids: PlayerId[]): void; label: string; max?: number }) {
  const [v, setV] = useState<PlayerId[]>([])
  return (
    <>
      <TapOrder players={players} value={v} onChange={(x) => setV(max ? x.slice(-max) : x)} />
      <BottomBar>
        <Button size="xl" disabled={!v.length || (!!max && v.length !== max)} onClick={() => onDone(v)}>
          {label}
        </Button>
      </BottomBar>
    </>
  )
}

type View = Pick<Mine, 'victim' | 'potions' | 'guardLast' | 'extra' | 'wolfVotes'> & { wolves: PlayerId[] }

/** What a role does at its night step (on its own phone, or entered by the narrator). */
function StepUI({ step, s, self, view, act, player, mj }: { step: StepId; s: S; self: PlayerId; view: View; act: Act; player: P['player']; mj?: boolean }) {
  const [save, setSave] = useState(false)
  const [kill, setKill] = useState<PlayerId | null>(null)
  useEffect(() => {
    if (!mj) buzz(200)
  }, [mj])
  const alive = s.players.filter((x) => s.alive.includes(x.id))
  const others = alive.filter((x) => x.id !== self)
  const title = mj ? null : <Prompt label="À toi">{STEPS.find((x) => x.id === step)!.say}</Prompt>

  switch (step) {
    case 'soeurs':
    case 'freres':
    case 'amoureux':
      return (
        <BottomBar>
          <Button size="xl" onClick={() => act({ t: 'ok' })}>
            Suivant
          </Button>
        </BottomBar>
      )
    case 'cupidon':
      return (
        <>
          {title}
          <Multi players={alive} max={2} onDone={([a, b]) => act({ t: 'cupid', a, b })} label="Unir ces deux-là" />
        </>
      )
    case 'sauvage':
      return (
        <>
          {title}
          <PickOne players={others} onPick={(target) => act({ t: 'model', target })} label="Choisir ce modèle" />
        </>
      )
    case 'chienloup':
      return (
        <>
          {title}
          <div className="grid grid-cols-2 gap-2">
            <Button size="xl" variant="secondary" onClick={() => act({ t: 'dog', wolf: false })}>
              🐕 Village
            </Button>
            <Button size="xl" variant="destructive" onClick={() => act({ t: 'dog', wolf: true })}>
              🐺 Loups
            </Button>
          </div>
        </>
      )
    case 'comedien':
      return (
        <>
          {title}
          <Choices
            items={[...(view.extra ?? []).map((r) => ({ value: r as string, label: `${ROLE[r].emoji} ${ROLE[r].name}` })), { value: '', label: 'Rien cette nuit' }]}
            value={null}
            onChange={(r) => act({ t: 'borrow', role: r || null })}
          />
        </>
      )
    case 'salvateur':
      return (
        <>
          {title}
          <PickOne players={alive.filter((x) => x.id !== view.guardLast)} onPick={(target) => act({ t: 'guard', target })} label="Protéger" />
        </>
      )
    case 'voyante':
      return (
        <>
          {title}
          <PickOne players={others} onPick={(target) => act({ t: 'see', target })} label="Regarder sa carte" />
        </>
      )
    case 'renard':
      return (
        <>
          {title}
          <PickOne players={alive} onPick={(target) => act({ t: 'fox', target })} label="Flairer (avec ses voisins)" />
        </>
      )
    case 'loups': {
      const prey = alive.filter((x) => !view.wolves.includes(x.id))
      if (mj) return <PickOne players={prey} onPick={(target) => act({ t: 'wolf', target })} label="Dévorer" />
      const votes = view.wolfVotes ?? {}
      return (
        <>
          {title}
          <p className="text-sm text-muted-foreground">Mettez-vous d’accord : la victime est choisie quand toute la meute vise la même personne.</p>
          <div className="grid grid-cols-2 gap-2" role="radiogroup">
            {prey.map((x) => {
              const by = Object.entries(votes).filter(([, t]) => t === x.id).map(([w]) => w)
              return (
                <button
                  key={x.id}
                  role="radio"
                  aria-checked={votes[self] === x.id}
                  onClick={() => act({ t: 'wolf', target: x.id })}
                  className={cn('flex min-h-14 flex-col items-start gap-1 rounded-2xl border-2 bg-card px-3 py-2 text-left', votes[self] === x.id ? 'border-destructive bg-destructive/15' : 'border-transparent')}
                >
                  <span className="flex w-full min-w-0 items-center gap-2">
                    <Avatar p={x} size={28} />
                    <span className="min-w-0 truncate font-medium">{x.name}</span>
                  </span>
                  {by.length > 0 && <span className="text-xs text-destructive">🐺 {by.map((w) => player(w).name).join(', ')}</span>}
                </button>
              )
            })}
          </div>
        </>
      )
    }
    case 'sorciere': {
      const life = view.potions?.life && !!view.victim
      return (
        <>
          {title}
          <p className="rounded-2xl bg-card p-4 text-center text-lg">{view.victim ? `Les loups ont attaqué ${player(view.victim).name}.` : 'Les loups n’ont attaqué personne.'}</p>
          {life && (
            <Button size="lg" variant={save ? 'default' : 'secondary'} aria-pressed={save} onClick={() => setSave(!save)}>
              🧪 Potion de vie : {save ? 'je le ou la sauve' : 'ne pas sauver'}
            </Button>
          )}
          {view.potions?.death && (
            <>
              <p className="font-semibold">☠️ Potion de mort (facultatif)</p>
              <PlayerPicker players={alive} value={kill} onChange={(id) => setKill(kill === id ? null : id)} />
            </>
          )}
          <BottomBar>
            <Button size="xl" onClick={() => act({ t: 'witch', save, kill })}>
              {save || kill ? 'Valider' : 'Ne rien faire'}
            </Button>
          </BottomBar>
        </>
      )
    }
    case 'corbeau':
      return (
        <>
          {title}
          <PickOne
            players={alive}
            onPick={(target) => act({ t: 'raven', target })}
            label="Marquer"
            extra={
              <Button variant="ghost" onClick={() => act({ t: 'raven', target: null })}>
                Ne marquer personne
              </Button>
            }
          />
        </>
      )
  }
}

// ---------- Always visible ----------

function Village({ s, all, player }: { s: S; all?: H; player: P['player'] }) {
  const dead = Object.fromEntries(s.dead.map((d) => [d.id, d.role]))
  const ids = s.circle.filter((id) => all?.role[id] || dead[id] || s.alive.includes(id))
  if (s.phase === 'end') return null
  return (
    <Section title={`Le village (${s.alive.length} en vie)`}>
      <ul className="grid grid-cols-2 gap-2">
        {ids.map((id) => {
          const p = player(id)
          const role = dead[id] ?? all?.role[id] ?? (s.idiot === id ? 'idiot' : undefined)
          return (
            <li key={id} className={cn('flex items-center gap-2 rounded-2xl bg-card px-3 py-2', dead[id] && 'opacity-50')}>
              <Avatar p={p} size={28} off={!!dead[id]} crown={s.captain === id && s.alive.includes(id)} />
              <span className={cn('min-w-0 flex-1 truncate font-medium', dead[id] && 'line-through')}>{p.name}</span>
              {role && (
                <span title={ROLE[role].name} aria-label={ROLE[role].name}>
                  {ROLE[role].emoji}
                </span>
              )}
            </li>
          )
        })}
      </ul>
    </Section>
  )
}

function Log({ all }: { all: H }) {
  return (
    <details className="rounded-2xl bg-muted/50 p-4">
      <summary className="cursor-pointer font-semibold">👁️ Tout ce qui s’est passé</summary>
      <ul className="mt-2 flex flex-col gap-1 text-sm text-muted-foreground">
        {[...all.log].reverse().map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ul>
    </details>
  )
}
