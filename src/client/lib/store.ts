/** Same values kept in memory: with blocked storage the app still remembers until the page is closed. */
const mem = new Map<string, string>()

/** localStorage can throw (private mode, blocked storage): never let it break the app. */
export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key) ?? mem.get(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    const raw = mem.get(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  }
}

export function store(key: string, value: unknown) {
  if (value === undefined) mem.delete(key)
  else mem.set(key, JSON.stringify(value))
  try {
    if (value === undefined) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* storage unavailable: the in-memory copy above is all we have */
  }
}

export type Profile = { name: string; color: number; photo?: string }
export type SavedPack = { id: string; name: string; gameId: string; kind: 'prompts' | 'wheel'; editKey?: string }

export const K = {
  profile: 'games:profile',
  local: 'games:local',
  last: 'games:last',
  packs: 'games:packs',
  mute: 'games:mute',
  theme: 'games:theme',
  vibrate: 'games:vibrate',
  lastGame: 'games:lastGame',
  token: (code: string) => `games:tok:${code}`,
}
