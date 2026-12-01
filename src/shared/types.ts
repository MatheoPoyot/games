export type PlayerId = string

/** `photo`: an avatar image (a data URL on a single phone, a /api/avatar URL online). */
export type Player = { id: PlayerId; name: string; color: number; photo?: string }

/** Who must act now. `secret`: on a single phone, hide the screen and pass it to each of them in turn. */
export type Pending = { players: PlayerId[]; secret: boolean }

export type Ctx = {
  /** content ids already drawn earlier in the evening (avoid repeats) */
  used: Set<string>
  /** lines from a custom pack */
  custom: string[]
  customOnly: boolean
}

export type BaseState = {
  phase: string
  round: number
  rounds: number
  players: Player[]
  scores: Record<PlayerId, number>
  /** incremented on every applied action, used to drop stale "next" taps */
  step?: number
  done?: boolean
  /** content ids drawn by this game */
  used?: string[]
  /** per-player secrets: each player only receives their own entry */
  private?: Record<PlayerId, unknown>
  /** never sent to any client while the game runs online */
  hidden?: unknown
  /** sub-game state (Le Marathon) */
  sub?: BaseState
}

export type Action = { t: string; step?: number; [k: string]: unknown }

export type GameDef<S extends BaseState = any> = {
  setup(players: Player[], opts: Record<string, any>, ctx: Ctx): S
  /** Receives a clone it may mutate. Throws GameError on invalid actions. */
  act(state: S, action: any, by: PlayerId): S
  pending(state: S): Pending
  /** Epoch ms at which the host (server, or the phone in single-phone mode) applies { t: 'timeout' }. */
  alarm?(state: S): number | null
}

export type GameRun = { id: string; opts: Record<string, any>; packId?: string; state: BaseState; pending: Pending }

export type RoomView = {
  code: string
  hostId: PlayerId
  me: PlayerId
  players: (Player & { connected: boolean })[]
  totals: Record<PlayerId, number>
  game: GameRun | null
}
