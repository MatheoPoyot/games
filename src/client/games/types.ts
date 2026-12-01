import type { Action, Pending, Player, PlayerId } from '@shared/types.ts'

export type GameProps<S> = {
  s: S
  /** who is holding this phone right now (null: everyone, e.g. a reveal on a single phone) */
  me: PlayerId | null
  /** `me` is expected to act now */
  can: boolean
  pending: Pending
  /** may press "Suivant" (host online, anyone on a single phone) */
  host: boolean
  local: boolean
  color: string
  act(a: Omit<Action, 'step'>): void
  player(id: PlayerId): Player
}
