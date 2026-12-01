import { K, load } from './store'
import { useEffect } from 'react'

/** Keeps the screen on while a game runs (HTTPS only; silently ignored elsewhere). */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    const grab = () => {
      if (document.visibilityState === 'visible')
        navigator.wakeLock.request('screen').then((l) => (lock = l), () => {})
    }
    grab()
    document.addEventListener('visibilitychange', grab)
    return () => {
      document.removeEventListener('visibilitychange', grab)
      lock?.release().catch(() => {})
    }
  }, [active])
}

export const buzz = (ms = 60) => {
  if (!load<boolean>(K.vibrate, true)) return
  try {
    navigator.vibrate?.(ms)
  } catch {
    /* not supported */
  }
}

export async function share(url: string, title: string) {
  if (navigator.share) {
    try {
      await navigator.share({ url, title })
      return 'shared'
    } catch {
      return 'cancelled'
    }
  }
  await navigator.clipboard?.writeText(url).catch(() => {})
  return 'copied'
}
