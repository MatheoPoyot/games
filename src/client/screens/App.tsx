import { AnimatePresence, motion } from 'motion/react'
import { Settings } from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router'
import { useState, type ReactNode } from 'react'
import { ProfileForm } from '@/components/ProfileForm'
import { Avatar, BottomBar, Screen } from '@/components/kit'
import { TabBar } from '@/components/TabBar'
import { TopBar } from '@/components/TopBar'
import { Button } from '@/components/ui/button'
import { Drawer, DrawerContent, DrawerTitle } from '@/components/ui/drawer'
import { useWakeLock } from '@/lib/device'
import { useLocalSession, useOnlineSession, type Session } from '@/lib/session'
import { GameShell } from './GameShell'
import { Play, useWide } from './Play'
import { hasName, ProfileDrawer, ProfileTab } from './Profile'
import { LocalSalon, OnlineSalon, useProfile } from './Salon'
import { SettingsTab } from './Settings'

type Tab = 'jouer' | 'salon' | 'profil' | 'reglages'
type Pages = Record<Tab, (compact?: boolean) => ReactNode>
function useTab(): Tab {
  const last = useLocation().pathname.split('/').filter(Boolean).at(-1)
  return last === 'salon' || last === 'profil' || last === 'reglages' ? last : 'jouer'
}

function Tabs({ base, pages, session }: { base: string; pages: Pages; session: Session }) {
  const tab = useTab()
  // on arrival, ask who you are (name + photo or colour) while no name is saved
  const [ask, setAsk] = useState(() => !hasName())
  const wide = useWide()
  return (
    <>
      {wide ? <Dashboard pages={pages} onProfile={() => setAsk(true)} /> : <Phone base={base} pages={pages} tab={tab} />}
      <ProfileDrawer session={session} open={ask} onOpenChange={setAsk} />
    </>
  )
}

function Phone({ base, pages, tab }: { base: string; pages: Pages; tab: Tab }) {
  return (
    // the Jouer tab is sized to one screen; other tabs keep room under the tab bar
    <Screen className={tab === 'jouer' ? 'pb-[calc(5.5rem+max(env(safe-area-inset-bottom),0.75rem))]' : 'pb-32'}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={tab}
          className="flex flex-col gap-8 [@media(max-height:700px)]:gap-5"
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10, scale: 0.98 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
        >
          {pages[tab]()}
        </motion.div>
      </AnimatePresence>
      <TabBar base={base} />
    </Screen>
  )
}

/** Computer (lg): no tabs, one screen. Games on the left, salon and profile in a side column, settings in a drawer. */
function Dashboard({ pages, onProfile }: { pages: Pages; onProfile(): void }) {
  const [settings, setSettings] = useState(false)
  const [profile] = useProfile()
  return (
    <main className="mx-auto grid h-dvh w-full max-w-[120rem] grid-cols-[minmax(0,1fr)_19rem] gap-6 p-6 xl:grid-cols-[minmax(0,1fr)_23rem] xl:gap-10 xl:p-8">
      <div className="min-h-0">{pages.jouer()}</div>
      {/* the side column scrolls on its own; padding keeps focus rings and borders from being clipped */}
      <aside className="-m-2 flex min-h-0 flex-col gap-6 overflow-y-auto p-2 [scrollbar-width:thin] [&_h1]:text-2xl">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-3 font-display text-2xl font-black text-primary">
            <img src="/icon.svg" alt="" className="size-11" />
            Games
          </span>
          <span className="flex items-center gap-2">
            <button onClick={onProfile} aria-label="Modifier mon profil" className="rounded-full transition-transform hover:scale-105 active:scale-95">
              <Avatar p={{ ...profile, name: profile.name.trim() || '?' }} size={48} />
            </button>
            <Button variant="secondary" size="icon-lg" aria-label="Réglages" onClick={() => setSettings(true)}>
              <Settings />
            </Button>
          </span>
        </div>
        {pages.salon()}
        {pages.profil(true)}
      </aside>
      <Drawer open={settings} onOpenChange={setSettings}>
        <DrawerContent>
          <div className="mx-auto flex w-full max-w-md flex-col gap-8 px-4 pt-4 pb-6">
            <DrawerTitle className="sr-only">Réglages</DrawerTitle>
            {pages.reglages()}
          </div>
        </DrawerContent>
      </Drawer>
    </main>
  )
}

/** Single-phone mode: "/", "/salon", "/profil", "/reglages". */
export function LocalApp() {
  const { session, setPlayers, resetTotals } = useLocalSession()
  if (session.game) return <GameShell session={session} />
  return (
    <Tabs
      base=""
      session={session}
      pages={{
        jouer: () => <Play session={session} count={session.players.length} salon="/salon" />,
        salon: () => <LocalSalon session={session} setPlayers={setPlayers} />,
        profil: (compact) => <ProfileTab session={session} onReset={resetTotals} compact={compact} />,
        reglages: () => <SettingsTab />,
      }}
    />
  )
}

function Center({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <Screen className="items-center justify-center text-center">
      <p className="font-display text-3xl font-black">{title}</p>
      {children}
      <Button asChild variant="secondary" size="lg">
        <Link to="/salon">Retour au salon</Link>
      </Button>
    </Screen>
  )
}

/** Online room: same tabs under "/r/CODE/…", so invite links and QR codes keep working. */
export function OnlineApp() {
  const code = (useParams().code ?? '').toUpperCase()
  const o = useOnlineSession(code)
  const [profile, setProfile] = useProfile()
  // A phone that falls asleep in the lobby is seen as gone and left out of the next game.
  useWakeLock(true)

  if (o.status === 'kicked') return <Center title="Tu as été retiré de la salle" />
  if (o.status === 'error')
    return (
      <Center title={o.error || 'Salle introuvable'}>
        <p className="text-muted-foreground">Vérifie le code {code} avec l’hôte.</p>
      </Center>
    )
  if (o.status === 'needName')
    return (
      <Screen>
        <TopBar title={`Salle ${code}`} back="/salon" />
        <p className="text-muted-foreground">Choisis ton prénom pour rejoindre la partie.</p>
        <ProfileForm value={profile} onChange={setProfile} onSubmit={() => o.join({ name: profile.name.trim(), color: profile.color, photo: profile.photo })} />
        <BottomBar>
          <Button size="xl" disabled={!profile.name.trim()} onClick={() => o.join({ name: profile.name.trim(), color: profile.color, photo: profile.photo })}>
            Rejoindre
          </Button>
        </BottomBar>
      </Screen>
    )
  const session: Session | null = o.session
  if (!session) return <Center title="Connexion…" />
  const g = session.game
  if (g && g.state.players.some((p) => p.id === session.me)) return <GameShell session={session} />

  const base = `/r/${code}`
  const host = session.players.find((p) => p.id === session.hostId)
  const count = session.players.filter((p) => p.connected).length
  return (
    <Tabs
      base={base}
      session={session}
      pages={{
        jouer: () => (
          <Play session={session} count={count} salon={`${base}/salon`} note={session.isHost ? undefined : `${host?.name ?? 'L’hôte'} choisit…`} />
        ),
        salon: () => <OnlineSalon o={o} session={session} code={code} />,
        profil: (compact) => <ProfileTab session={session} compact={compact} />,
        reglages: () => <SettingsTab />,
      }}
    />
  )
}
