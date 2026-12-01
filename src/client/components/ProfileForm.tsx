import { Camera, Check, Trash2 } from 'lucide-react'
import { useId } from 'react'
import { COLORS } from '@/lib/colors'
import type { Profile } from '@/lib/store'
import { cn } from '@/lib/utils'
import { PhotoPick } from './PhotoPick'
import { Avatar } from './kit'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Label } from './ui/label'

export function ProfileForm({ value, onChange, onSubmit }: { value: Profile; onChange(p: Profile): void; onSubmit?(): void }) {
  const shown = { ...value, name: value.name.trim() || '?' }
  const id = useId()
  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit?.()
      }}
    >
      <div className="flex items-center gap-4">
        <PhotoPick label={value.photo ? 'Changer ta photo' : 'Ajouter une photo'} onPhoto={(photo) => onChange({ ...value, photo })} className="relative shrink-0">
          <Avatar p={shown} size={84} />
          <span className="absolute -right-1 -bottom-1 flex size-8 items-center justify-center rounded-full bg-primary text-primary-foreground ring-4 ring-card">
            <Camera className="size-4" aria-hidden />
          </span>
        </PhotoPick>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <Label htmlFor={id} className="text-base">Ton prénom</Label>
          <Input
            id={id}
            autoFocus
            autoComplete="given-name"
            maxLength={20}
            value={value.name}
            onChange={(e) => onChange({ ...value, name: e.target.value })}
            className="h-12 text-lg"
            placeholder="Ex : Léa"
          />
        </div>
      </div>
      {value.photo ? (
        <Button type="button" variant="secondary" size="sm" className="self-start" onClick={() => onChange({ ...value, photo: undefined })}>
          <Trash2 /> Retirer la photo
        </Button>
      ) : (
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-3 text-sm text-muted-foreground">Pas de photo ? Choisis ta couleur :</legend>
          <div className="grid grid-cols-6 gap-3">
            {COLORS.map((c, i) => (
              <button
                key={c}
                type="button"
                aria-label={`Couleur ${i + 1}`}
                aria-pressed={value.color === i}
                onClick={() => onChange({ ...value, color: i })}
                className={cn(
                  'flex aspect-square items-center justify-center rounded-full transition-transform duration-150 active:scale-90',
                  value.color === i && 'ring-2 ring-foreground ring-offset-2 ring-offset-card',
                )}
                style={{ background: c }}
              >
                {value.color === i && <Check className="size-5 text-[#0F0F23]" strokeWidth={3} aria-hidden />}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      <button type="submit" hidden />
    </form>
  )
}
