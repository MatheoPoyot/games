import { useState } from 'react'
import type { GameMeta } from '@shared/games/meta.ts'
import { GameIcon } from './icons'

/** 3D render of a game (public/tiles/<id>.webp), or its icon until the render exists. */
export function GameArt({ meta, className, iconClass }: { meta: GameMeta; className?: string; iconClass?: string }) {
  const [broken, setBroken] = useState(false)
  if (broken) return <GameIcon name={meta.icon} className={iconClass ?? className} />
  return <img src={`/tiles/${meta.id}.webp`} alt="" loading="lazy" draggable={false} onError={() => setBroken(true)} className={className} />
}
