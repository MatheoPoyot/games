import type { ReactNode } from 'react'
import { toast } from 'sonner'
import { toAvatar } from '@/lib/photo'
import { cn } from '@/lib/utils'

/** Wraps any content in a tappable label that opens the camera or the photo library. */
export function PhotoPick({ onPhoto, children, label, className }: { onPhoto(dataUrl: string): void; children: ReactNode; label: string; className?: string }) {
  return (
    <label aria-label={label} className={cn('cursor-pointer', className)}>
      {children}
      <input
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={async (e) => {
          const file = e.target.files?.[0]
          e.target.value = '' // picking the same file again still fires
          if (!file) return
          try {
            onPhoto(await toAvatar(file))
          } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Photo illisible')
          }
        }}
      />
    </label>
  )
}
