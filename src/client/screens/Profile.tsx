import { ChevronRight, Package } from 'lucide-react'
import { Link } from 'react-router'
import { ProfileForm } from '@/components/ProfileForm'
import { call, type Session } from '@/lib/session'
import { Totals } from './Lobby'
import { useProfile } from './Salon'

/** "Profil" tab: who I am when I create/join a room, the evening ranking, my custom packs. */
export function ProfileTab({ session, onReset }: { session: Session; onReset?(): void }) {
  const [profile, setProfile] = useProfile()
  return (
    <>
      <h1 className="-mb-3 text-3xl font-black">Profil</h1>
      <section className="rounded-3xl bg-card p-4 border">
        <ProfileForm
          value={profile}
          onChange={(p) => {
            setProfile(p)
            // in a room, the new photo shows on everyone's phone right away
            if (session.mode === 'online' && p.photo !== profile.photo) call('photo', { photo: p.photo ?? null })
          }}
        />
        <p className="mt-3 text-sm text-muted-foreground">Utilisé quand tu crées ou rejoins une salle.</p>
      </section>
      <Link to="/packs" className="flex min-h-14 items-center gap-3 rounded-3xl bg-card px-4 font-semibold border">
        <Package className="size-5 text-primary" aria-hidden />
        <span className="flex-1">Mes questions perso</span>
        <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
      </Link>
      <Totals session={session} onReset={onReset} />
    </>
  )
}
