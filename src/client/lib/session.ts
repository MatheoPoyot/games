import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { io, type Socket } from 'socket.io-client'
import { toast } from 'sonner'
import { apply } from '@shared/engine.ts'
import { loadGame } from '@shared/games/index.ts'
import type { Action, GameRun, Player, PlayerId, RoomView } from '@shared/types.ts'
import { K, load, store } from './store'

/** One interface for both modes, so lobby and game screens are written once. */
export type Session = {
  mode: 'local' | 'online'
  code?: string
  me: PlayerId | null
  hostId: PlayerId | null
  isHost: boolean
  players: (Player & { connected?: boolean })[]
  totals: Record<PlayerId, number>
  game: GameRun | null
  start(gameId: string, opts: Record<string, any>, packId?: string): Promise<boolean>
  act(action: Action, by?: PlayerId): Promise<void>
  abort(): void
  /** online only: take over when the host is gone */
  claimHost?(): void
}

export async function fetchPack(id: string) {
  const r = await fetch(`/api/packs/${encodeURIComponent(id)}`)
  const body = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(body.error ?? 'Pack introuvable')
  return body as { id: string; name: string; gameId: string; kind: 'prompts' | 'wheel'; items: any[] }
}

const errMsg = (e: unknown) => (e instanceof Error ? e.message : 'Erreur')

// ---------- Un seul téléphone ----------

type LocalData = { players: Player[]; totals: Record<PlayerId, number>; used: string[]; game: GameRun | null }
const EMPTY: LocalData = { players: [], totals: {}, used: [], game: null }

export function useLocalSession() {
  const [data, setData] = useState<LocalData>(() => load(K.local, EMPTY))
  const ref = useRef(data)
  const commit = useCallback((d: LocalData) => {
    ref.current = d
    setData(d)
    store(K.local, d)
  }, [])

  const session: Session = {
    mode: 'local',
    me: null,
    hostId: null,
    isHost: true,
    players: data.players,
    totals: data.totals,
    game: data.game,
    async start(gameId, opts, packId) {
      try {
        const def = await loadGame(gameId)
        const custom = packId ? (await fetchPack(packId)).items : []
        const d = ref.current
        const state = def.setup(d.players, { ...opts, local: true }, { used: new Set(d.used), custom, customOnly: !!opts.customOnly })
        commit({ ...d, game: { id: gameId, opts, packId, state, pending: def.pending(state) } })
        return true
      } catch (e) {
        toast.error(errMsg(e))
        return false
      }
    },
    async act(action, by) {
      const d = ref.current
      if (!d.game || !by) return
      try {
        const def = await loadGame(d.game.id)
        const state = apply(def, d.game.state, action, by)
        const next = { ...d, game: { ...d.game, state, pending: def.pending(state) } }
        if (state.done) {
          next.totals = { ...d.totals }
          for (const [id, pts] of Object.entries<number>(state.scores)) next.totals[id] = (next.totals[id] ?? 0) + pts
          next.used = [...new Set([...d.used, ...(state.used ?? [])])].slice(-5000)
        }
        commit(next)
      } catch (e) {
        if (errMsg(e) !== 'Déjà fait') toast.error(errMsg(e))
      }
    },
    abort() {
      commit({ ...ref.current, game: null })
    },
  }
  // Delayed trigger (La Bombe): on a single phone, the phone itself fires it.
  useEffect(() => {
    const g = data.game
    if (!g) return
    let live = true
    let t: ReturnType<typeof setTimeout> | undefined
    loadGame(g.id).then((def) => {
      const at = def.alarm?.(g.state)
      if (live && at) t = setTimeout(() => session.act({ t: 'timeout' }, g.state.players[0]?.id), Math.max(0, at - Date.now()))
    })
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [data.game])

  return {
    session,
    setPlayers: (players: Player[]) => commit({ ...ref.current, players }),
    resetTotals: () => commit({ ...ref.current, totals: {} }),
  }
}

// ---------- Chacun son téléphone ----------

let socket: Socket | null = null
export const getSocket = () => (socket ??= io({ transports: ['websocket', 'polling'] }))

export async function call(ev: string, payload: unknown = {}): Promise<Record<string, any>> {
  const r = (await getSocket().timeout(8000).emitWithAck(ev, payload).catch(() => ({ error: 'Connexion perdue, réessaie' }))) as Record<string, any>
  if (r.error && r.error !== 'Déjà fait') toast.error(r.error)
  return r
}

export type OnlineStatus = 'connecting' | 'needName' | 'ready' | 'error' | 'kicked'

export function useOnlineSession(code: string) {
  const [view, setView] = useState<RoomView | null>(null)
  const [status, setStatus] = useState<OnlineStatus>('connecting')
  const [error, setError] = useState('')

  const join = useCallback(
    async (extra: Record<string, unknown> = {}) => {
      const r = (await getSocket().emitWithAck('join', { code, token: load<string | undefined>(K.token(code), undefined), ...extra })) as Record<string, any>
      if (r.error) {
        setError(r.error)
        setStatus((st) => (st === 'needName' && extra.name ? 'needName' : 'error'))
        if (extra.name) toast.error(r.error)
      } else if (r.needName) setStatus('needName')
      else {
        store(K.token(code), r.token)
        store(K.last, code)
        setStatus('ready')
      }
    },
    [code],
  )

  useEffect(() => {
    const s = getSocket()
    const onRoom = (v: RoomView) => v.code === code && setView(v)
    const onConnect = () => join()
    const onKicked = () => {
      store(K.token(code), undefined)
      setStatus('kicked')
    }
    s.on('room', onRoom)
    s.on('connect', onConnect)
    s.on('kicked', onKicked)
    // Back from a locked screen, the socket often looks alive but is dead: check now instead of showing an old state.
    const onVisible = async () => {
      if (document.visibilityState !== 'visible' || !s.connected) return
      await s.timeout(3000).emitWithAck('join', { code, token: load<string | undefined>(K.token(code), undefined) }).catch(() => s.disconnect().connect())
    }
    document.addEventListener('visibilitychange', onVisible)
    if (s.connected) join()
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      s.off('room', onRoom)
      s.off('connect', onConnect)
      s.off('kicked', onKicked)
    }
  }, [code, join])

  const session = useMemo<Session | null>(
    () =>
      view && {
        mode: 'online',
        code,
        me: view.me,
        hostId: view.hostId,
        isHost: view.me === view.hostId,
        players: view.players,
        totals: view.totals,
        game: view.game,
        start: async (gameId, opts, packId) => !(await call('start', { gameId, opts, packId })).error,
        act: async (a) => void (await call('act', a)),
        abort: () => void call('abort'),
        claimHost: () => void call('claimHost'),
      },
    [view, code],
  )

  return {
    session,
    status,
    error,
    join,
    kick: (pid: PlayerId) => call('kick', { pid }),
    claimHost: () => call('claimHost'),
    leave: async () => {
      await call('leave')
      store(K.token(code), undefined)
      store(K.last, undefined)
    },
  }
}
