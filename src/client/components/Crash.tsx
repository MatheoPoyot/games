import { RotateCw } from 'lucide-react'
import { Component, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'

const KEY = 'games:reloaded'

/** Never a blank screen. A page opened before an update misses files or games: reloading fixes it, and the
 *  room (token) or the single-phone game (localStorage) is found again. Once per 30 s, so it cannot loop. */
export class Crash extends Component<{ children: ReactNode; fallback?: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(e: unknown) {
    console.error(e)
    if (this.props.fallback !== undefined) return // an optional part of the screen: the rest keeps working
    try {
      if (!navigator.onLine || Date.now() - Number(sessionStorage.getItem(KEY) ?? 0) < 30_000) return
      sessionStorage.setItem(KEY, String(Date.now()))
      location.reload()
    } catch {
      /* no storage to prevent a loop: leave it to the button */
    }
  }
  render() {
    if (!this.state.failed) return this.props.children
    if (this.props.fallback !== undefined) return this.props.fallback
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-5 px-4 text-center" role="alert">
        <p className="font-display text-3xl font-black">Petit souci d’affichage</p>
        <p className="text-muted-foreground">Ta partie n’est pas perdue : recharge la page pour la retrouver.</p>
        <Button size="xl" onClick={() => location.reload()}>
          <RotateCw /> Recharger
        </Button>
      </main>
    )
  }
}
