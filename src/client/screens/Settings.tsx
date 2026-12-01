import { useState } from 'react'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { isMuted, setMuted } from '@/lib/sound'
import { K, load, store } from '@/lib/store'
import { getTheme, setTheme, type ThemePref } from '@/lib/theme'

const Row = ({ id, label, hint, checked, onChange }: { id: string; label: string; hint: string; checked: boolean; onChange(v: boolean): void }) => (
  <div className="flex items-center justify-between gap-4 py-2">
    <Label htmlFor={id} className="flex flex-col items-start gap-0.5 text-base">
      {label}
      <span className="text-sm font-normal text-muted-foreground">{hint}</span>
    </Label>
    <Switch id={id} checked={checked} onCheckedChange={onChange} />
  </div>
)

/** "Réglages" tab. */
export function SettingsTab() {
  const [theme, setT] = useState(getTheme())
  const [sound, setSound] = useState(!isMuted())
  const [vibrate, setVibrate] = useState(load<boolean>(K.vibrate, true))
  return (
    <>
      <h1 className="-mb-3 text-3xl font-black">Réglages</h1>
      <section className="flex flex-col gap-3 rounded-3xl bg-card p-4 border">
        <Label className="text-base">Thème</Label>
        <ToggleGroup
          type="single"
          variant="outline"
          className="w-full"
          value={theme}
          onValueChange={(v) => {
            if (!v) return
            setT(v as ThemePref)
            setTheme(v as ThemePref)
          }}
        >
          {(['auto', 'light', 'dark'] as const).map((v) => (
            <ToggleGroupItem key={v} value={v} className="h-12 flex-1">
              {{ auto: 'Auto', light: 'Clair', dark: 'Sombre' }[v]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <p className="text-sm text-muted-foreground">Auto suit le réglage du téléphone (sombre le soir).</p>
      </section>
      <section className="rounded-3xl bg-card px-4 py-2 border">
        <Row id="snd" label="Son" hint="Tic-tac et explosion de La Bombe" checked={sound} onChange={(v) => (setSound(v), setMuted(!v))} />
        <Row id="vib" label="Vibrations" hint="Quand c’est ton tour, à l’explosion…" checked={vibrate} onChange={(v) => (setVibrate(v), store(K.vibrate, v))} />
      </section>
      <Button
        variant="ghost"
        className="self-center text-destructive"
        onClick={() => {
          if (!confirm('Effacer joueurs, scores, salles et réglages enregistrés sur ce téléphone ?')) return
          try {
            localStorage.clear()
          } catch {
            /* nothing stored */
          }
          location.href = '/'
        }}
      >
        Effacer mes données sur ce téléphone
      </Button>
    </>
  )
}
