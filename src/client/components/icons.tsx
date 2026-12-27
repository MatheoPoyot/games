import { ArrowUpDown, Bomb, Brain, Clapperboard, Coins, Disc3, Gauge, Gavel, HeartHandshake, HatGlasses, ListOrdered, Moon, NotebookPen, ScanFace, Shuffle, Target, type LucideIcon } from 'lucide-react'

const ICONS: Record<string, LucideIcon> = { ArrowUpDown, Bomb, Brain, Clapperboard, Coins, Disc3, Gauge, Gavel, HeartHandshake, HatGlasses, ListOrdered, Moon, NotebookPen, ScanFace, Shuffle, Target }

export function GameIcon({ name, className }: { name: string; className?: string }) {
  const I = ICONS[name] ?? Shuffle
  return <I className={className} aria-hidden />
}
