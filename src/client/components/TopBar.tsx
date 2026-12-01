import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Button } from './ui/button'

export function TopBar({ title, back = '/', right }: { title: ReactNode; back?: string; right?: ReactNode }) {
  return (
    <header className="flex items-center gap-3">
      <Button asChild variant="secondary" size="icon-lg" aria-label="Retour">
        <Link to={back}>
          <ArrowLeft />
        </Link>
      </Button>
      <h1 className="min-w-0 flex-1 truncate text-2xl font-black">{title}</h1>
      {right}
    </header>
  )
}
