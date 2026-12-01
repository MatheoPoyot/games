import { Copy, Crown, LogOut, Plus, QrCode, Share2, Smartphone, UserX, Users, WifiOff, X } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import type { Player } from '@shared/types.ts'
import { PhotoPick } from '@/components/PhotoPick'
import { ProfileForm } from '@/components/ProfileForm'
import { Avatar, PlayerTag, Section } from '@/components/kit'
import { Button } from '@/components/ui/button'
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/ui/drawer'
import { Input } from '@/components/ui/input'
import { share } from '@/lib/device'
import { call, type Session, type useOnlineSession } from '@/lib/session'
import { K, load, store, type Profile } from '@/lib/store'
import { Ranking } from './GameShell'

/** The profile is shown in several places at once on a computer (side panel, "Créer une salle"): keep them in sync. */
export function useProfile() {
  const [p, setP] = useState<Profile>(() => load(K.profile, { name: '', color: Math.floor(Math.random() * 12) }))
  useEffect(() => {
    const on = (e: Event) => setP((e as CustomEvent<Profile>).detail)
    addEventListener('profile', on)
    return () => removeEventListener('profile', on)
  }, [])
  return [p, (v: Profile) => (store(K.profile, v), dispatchEvent(new CustomEvent('profile', { detail: v })))] as const
}

/** "Salon" tab in single-phone mode: the players around this phone, or go online. */
export function LocalSalon({ session, setPlayers }: { session: Session; setPlayers(p: Player[]): void }) {
  const nav = useNavigate()
  const [profile, setProfile] = useProfile()
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [creating, setCreating] = useState(false)
  const [busy, setBusy] = useState(false)
  const last = load<string | null>(K.last, null)
  const players = session.players

  const add = () => {
    const n = name.trim().slice(0, 20)
    if (!n) return
    if (players.some((p) => p.name.toLowerCase() === n.toLowerCase())) return toast.error('Ce prénom est déjà là')
    if (players.length >= 30) return toast.error('30 joueurs maximum')
    const used = new Set(players.map((p) => p.color))
    const color = [...Array(12).keys()].find((c) => !used.has(c)) ?? players.length % 12
    setPlayers([...players, { id: crypto.randomUUID().slice(0, 8), name: n, color }])
    setName('')
  }
  const create = async () => {
    if (!profile.name.trim()) return
    setBusy(true)
    const r = await call('create', { name: profile.name.trim(), color: profile.color, photo: profile.photo })
    setBusy(false)
    if (r.code) {
      store(K.token(r.code), r.token)
      nav(`/r/${r.code}`)
    }
  }

  return (
    <>
      <h1 className="-mb-3 text-3xl font-black">Salon</h1>

      <section className="flex flex-col gap-3 rounded-3xl bg-card p-4 border">
        <h2 className="flex items-center gap-2 text-lg font-extrabold">
          <Smartphone className="size-5 text-primary" aria-hidden /> Sur ce téléphone ({players.length})
        </h2>
        <ul className="flex flex-wrap gap-2">
          {players.map((p) => (
            <li key={p.id} className="flex items-center gap-2 rounded-full bg-muted p-1">
              <PhotoPick label={`Photo de ${p.name}`} onPhoto={(photo) => setPlayers(players.map((x) => (x.id === p.id ? { ...x, photo } : x)))}>
                <Avatar p={p} size={40} />
              </PhotoPick>
              <span className="font-medium">{p.name}</span>
              <Button variant="ghost" size="icon-sm" className="rounded-full" aria-label={`Retirer ${p.name}`} onClick={() => setPlayers(players.filter((x) => x.id !== p.id))}>
                <X />
              </Button>
            </li>
          ))}
        </ul>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            add()
          }}
        >
          <Input aria-label="Prénom du joueur" placeholder="Ajouter un joueur" value={name} maxLength={20} onChange={(e) => setName(e.target.value)} className="h-12 rounded-xl text-base" />
          <Button type="submit" size="icon-lg" aria-label="Ajouter" disabled={!name.trim()}>
            <Plus />
          </Button>
        </form>
        <p className="text-sm text-muted-foreground">On se passe le téléphone. Touche un avatar pour lui mettre une photo.</p>
      </section>

      <section className="flex flex-col gap-3 rounded-3xl bg-card p-4 border">
        <h2 className="flex items-center gap-2 text-lg font-extrabold">
          <Users className="size-5 text-primary" aria-hidden /> Chacun son téléphone
        </h2>
        <Button size="xl" onClick={() => setCreating(true)}>
          Créer une salle
        </Button>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (code.length === 4) nav(`/r/${code}`)
          }}
        >
          <Input
            aria-label="Code de la salle"
            autoCapitalize="characters"
            autoComplete="off"
            maxLength={4}
            placeholder="CODE"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
            className="h-14 flex-1 rounded-2xl text-center font-display text-2xl font-black tracking-[0.4em] uppercase"
          />
          <Button type="submit" size="xl" variant="secondary" disabled={code.length !== 4}>
            Rejoindre
          </Button>
        </form>
        {last && (
          <Button variant="secondary" size="lg" onClick={() => nav(`/r/${last}/salon`)}>
            Revenir dans la salle {last}
          </Button>
        )}
      </section>

      <Drawer open={creating} onOpenChange={setCreating}>
        <DrawerContent>
          <div className="mx-auto flex w-full max-w-md flex-col gap-5 px-4 pb-[max(env(safe-area-inset-bottom),1.5rem)]">
            <DrawerHeader className="px-0 text-left">
              <DrawerTitle className="text-2xl font-black">Créer une salle</DrawerTitle>
              <DrawerDescription>Tes potes rejoindront avec un code ou un QR code.</DrawerDescription>
            </DrawerHeader>
            <ProfileForm value={profile} onChange={setProfile} onSubmit={create} />
            <Button size="xl" onClick={create} disabled={!profile.name.trim() || busy}>
              Créer la salle
            </Button>
          </div>
        </DrawerContent>
      </Drawer>
    </>
  )
}

/** "Salon" tab inside an online room: code, invite, players, host controls. */
export function OnlineSalon({ o, session, code }: { o: ReturnType<typeof useOnlineSession>; session: Session; code: string }) {
  const nav = useNavigate()
  const [invite, setInvite] = useState(false)
  const url = `${location.origin}/r/${code}`
  const me = session.me!
  const host = session.players.find((p) => p.id === session.hostId)
  const g = session.game
  const connected = session.players.filter((p) => p.connected)
  const doShare = async () => {
    const r = await share(url, 'Rejoins ma partie sur Games')
    if (r === 'copied') toast.success('Lien copié')
  }

  return (
    <>
      <header className="-mb-3 flex items-center justify-between gap-3">
        <h1 className="text-3xl font-black">Salon</h1>
        <Button variant="secondary" size="lg" onClick={() => setInvite(true)}>
          <QrCode /> Inviter
        </Button>
      </header>

      <button onClick={() => setInvite(true)} className="flex flex-col items-center gap-1 rounded-3xl bg-card p-5 border" aria-label={`Code de la salle ${code.split('').join(' ')}, afficher le QR code`}>
        <span className="text-sm text-muted-foreground">Code de la salle</span>
        <span className="font-display text-6xl font-black tracking-[0.25em] text-primary">{code}</span>
        <span className="text-sm text-muted-foreground">Touche pour afficher le QR code</span>
      </button>

      {g && (
        <section className="rounded-2xl bg-card p-4 text-center border">
          <p className="font-semibold">Une partie est en cours.</p>
          <p className="text-sm text-muted-foreground">Tu joueras à la prochaine. En attendant, voici les scores :</p>
          <div className="mt-3 text-left">
            <Ranking scores={g.state.scores} players={g.state.players} />
          </div>
        </section>
      )}

      <Section title={`Joueurs (${connected.length})`}>
        <ul className="flex flex-col gap-2">
          {session.players.map((p) => (
            <li key={p.id} className="flex min-h-12 items-center justify-between gap-2 rounded-2xl bg-card px-3 py-2 border">
              <PlayerTag
                p={p}
                off={!p.connected}
                crown={p.id === session.hostId}
                extra={
                  <>
                    {p.id === me && <span className="text-xs text-muted-foreground">(toi)</span>}
                    {!p.connected && <WifiOff className="size-4 text-muted-foreground" aria-label="déconnecté" />}
                  </>
                }
              />
              {session.isHost && p.id !== me && (
                <Button variant="ghost" size="icon" aria-label={`Exclure ${p.name}`} onClick={() => confirm(`Exclure ${p.name} ?`) && o.kick(p.id)}>
                  <UserX />
                </Button>
              )}
            </li>
          ))}
        </ul>
        {host && !host.connected && !session.isHost && (
          <Button variant="secondary" size="lg" onClick={() => o.claimHost()}>
            <Crown /> {host.name} est parti·e : devenir l’hôte
          </Button>
        )}
      </Section>

      <Button
        variant="ghost"
        className="self-center text-muted-foreground"
        onClick={async () => {
          if (!confirm('Quitter la salle ?')) return
          await o.leave()
          nav('/salon')
        }}
      >
        <LogOut /> Quitter la salle
      </Button>

      <Drawer open={invite} onOpenChange={setInvite}>
        <DrawerContent>
          <div className="mx-auto flex w-full max-w-md flex-col items-center gap-5 px-4 pb-[max(env(safe-area-inset-bottom),1.5rem)]">
            <DrawerHeader className="px-0 text-center">
              <DrawerTitle className="text-2xl font-black">Inviter des potes</DrawerTitle>
              <DrawerDescription>Scanne le QR code ou tape le code {code} dans l’onglet Salon.</DrawerDescription>
            </DrawerHeader>
            <div className="rounded-3xl bg-white p-4">
              <QRCodeSVG value={url} size={220} marginSize={0} title={`QR code pour rejoindre la salle ${code}`} />
            </div>
            <p className="font-display text-5xl font-black tracking-[0.25em] text-primary">{code}</p>
            <div className="grid w-full grid-cols-2 gap-2">
              <Button size="lg" onClick={doShare}>
                <Share2 /> Partager
              </Button>
              <Button
                size="lg"
                variant="secondary"
                onClick={() => navigator.clipboard?.writeText(url).then(() => toast.success('Lien copié'), () => toast.error('Copie impossible'))}
              >
                <Copy /> Copier le lien
              </Button>
            </div>
          </div>
        </DrawerContent>
      </Drawer>
    </>
  )
}
