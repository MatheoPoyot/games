import { ChevronRight, Package } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/ui/drawer'
import { ProfileForm } from '@/components/ProfileForm'
import { call, type Session } from '@/lib/session'
import { K, load } from '@/lib/store'
import { Totals } from './Lobby'
import { useProfile } from './Salon'

/** "Profil" tab: who I am when I create/join a room, the evening ranking, my custom packs. */
/** `compact` (computer side column): the form lives in the profile popup instead. */
export function ProfileTab({ session, onReset, compact }: { session: Session; onReset?(): void; compact?: boolean }) {
  const [profile, setProfile] = useProfileSync(session)
  return (
    <>
      {!compact && (
        <>
          <h1 className="-mb-3 text-3xl font-black">Profil</h1>
          <section className="rounded-3xl bg-card p-4 border">
            <ProfileForm value={profile} onChange={setProfile} />
            <p className="mt-3 text-sm text-muted-foreground">Utilisé quand tu crées ou rejoins une salle.</p>
          </section>
        </>
      )}
      <Link to="/packs" className="flex min-h-14 items-center gap-3 rounded-3xl bg-card px-4 font-semibold border">
        <Package className="size-5 text-primary" aria-hidden />
        <span className="flex-1">Mes questions perso</span>
        <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
      </Link>
      <Totals session={session} onReset={onReset} />
    </>
  )
}

/** The profile, and in a room the new photo shows on everyone's phone right away. */
function useProfileSync(session: Session) {
  const [profile, setProfile] = useProfile()
  const set = (p: typeof profile) => {
    setProfile(p)
    if (session.mode === 'online' && p.photo !== profile.photo) call('photo', { photo: p.photo ?? null })
  }
  return [profile, set] as const
}

/** Profile popup: opened on arrival while no name is set, and from the avatar button on a computer. */
export function ProfileDrawer({ session, open, onOpenChange }: { session: Session; open: boolean; onOpenChange(o: boolean): void }) {
  const [profile, setProfile] = useProfileSync(session)
  const done = () => profile.name.trim() && onOpenChange(false)
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <div className="mx-auto flex w-full max-w-md flex-col gap-5 px-4 pb-[max(env(safe-area-inset-bottom),1.5rem)]">
          <DrawerHeader className="px-0 text-left">
            <DrawerTitle className="text-2xl font-black">Qui es-tu ?</DrawerTitle>
            <DrawerDescription>Ton prénom, et une photo ou une couleur. Tu pourras les changer quand tu veux.</DrawerDescription>
          </DrawerHeader>
          <ProfileForm value={profile} onChange={setProfile} onSubmit={done} />
          <Button size="xl" disabled={!profile.name.trim()} onClick={done}>
            C’est parti
          </Button>
        </div>
      </DrawerContent>
    </Drawer>
  )
}

export const hasName = () => !!load<{ name?: string }>(K.profile, { name: '' }).name?.trim()
