import { CheckCircle2 } from 'lucide-react'
import type { ReactNode } from 'react'
import type { BaseState } from '@shared/types.ts'
import { BottomBar } from '@/components/kit'
import { Button } from '@/components/ui/button'

export function Sent({ children = 'Réponse envoyée' }: { children?: ReactNode }) {
  return (
    <p className="flex items-center justify-center gap-2 rounded-2xl bg-success/15 p-4 font-semibold text-success" role="status">
      <CheckCircle2 className="size-5" aria-hidden /> {children}
    </p>
  )
}

/** "Next round" for the host (anyone on a single phone). */
export function NextBar({ s, host, act, label }: { s: BaseState; host: boolean; act(a: { t: string }): void; label?: string }) {
  const last = s.round + 1 >= s.rounds
  return (
    <BottomBar>
      {host ? (
        <Button size="xl" onClick={() => act({ t: 'next' })}>
          {label ?? (s.rounds === 1 ? 'Continuer' : last ? 'Voir les résultats' : 'Manche suivante')}
        </Button>
      ) : (
        <p className="py-3 text-center text-muted-foreground">L’hôte lance la suite…</p>
      )}
    </BottomBar>
  )
}
