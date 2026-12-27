import { Moon } from 'lucide-react'
import { ROLE, type RoleId } from '@shared/content/loup.ts'
import { cn } from '@/lib/utils'

export const CAMP_COLOR = { village: '#4ADE80', loups: '#F87171' }

/**
 * Flat card with a CSS flip, face = the Blender thumbnail. Used where many cards show at once (selection grid,
 * end of game) or as the placeholder of the 3D card while it loads. `role` null shows the back only.
 */
export function RoleCard({ role, flipped = true, size = 'md', onClick, label }: { role: RoleId | null; flipped?: boolean; size?: 'sm' | 'md' | 'lg' | 'fill'; onClick?(): void; label?: string }) {
  const r = role ? ROLE[role] : null
  const w = { sm: 'w-20', md: 'w-36', lg: 'w-56', fill: 'w-full' }[size]
  const face = 'absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-2xl border-2 p-2 text-center [backface-visibility:hidden]'
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag onClick={onClick} className={cn('relative aspect-[5/7] shrink-0 [perspective:800px]', w)} aria-label={label ?? (flipped && r ? r.name : 'Carte cachée')}>
      <div className={cn('relative size-full transition-transform duration-700 ease-[cubic-bezier(.3,1.4,.5,1)] [transform-style:preserve-3d]', flipped && r && '[transform:rotateY(180deg)]')}>
        <div className={cn(face, 'border-amber-300/40 bg-[radial-gradient(circle_at_50%_30%,#312e81,#0f0f23)]')}>
          <Moon className={cn('text-amber-200', size === 'sm' ? 'size-6' : 'size-12')} aria-hidden />
        </div>
        {r && (
          <div className="absolute inset-0 [transform:rotateY(180deg)] [backface-visibility:hidden]">
            <img src={`/loup/${r.id}.webp`} alt="" draggable={false} className="size-full object-contain" />
            {size !== 'sm' && ( // small cards always have their name written underneath
              <span
                className={cn('absolute inset-x-0 bottom-[18%] text-center font-display leading-tight font-black text-amber-100 drop-shadow', size === 'md' ? 'text-xs' : 'text-sm')}
                style={{ textShadow: `0 0 6px ${CAMP_COLOR[r.camp]}` }}
              >
                {r.name}
              </span>
            )}
          </div>
        )}
      </div>
    </Tag>
  )
}
