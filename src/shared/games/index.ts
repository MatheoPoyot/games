import { fail } from '../engine.ts'
import type { GameDef } from '../types.ts'

// Lazy so the client only downloads the logic + content of the game being played.
const loaders: Record<string, () => Promise<{ default: GameDef }>> = {
  marathon: () => import('./marathon.ts'),
  quitte: () => import('./quitte.ts'),
  classement: () => import('./classement.ts'),
  proces: () => import('./proces.ts'),
  roue: () => import('./roue.ts'),
  pitch: () => import('./pitch.ts'),
  jauge: () => import('./jauge.ts'),
  copain: () => import('./copain.ts'),
  compte: () => import('./compte.ts'),
  miroir: () => import('./miroir.ts'),
  pilepoil: () => import('./pilepoil.ts'),
  telepathie: () => import('./telepathie.ts'),
  bombe: () => import('./bombe.ts'),
  petitbac: () => import('./petitbac.ts'),
  intrus: () => import('./intrus.ts'),
  loup: () => import('./loup.ts'),
}

const cache: Record<string, GameDef> = {}

export async function loadGame(id: string): Promise<GameDef> {
  const load = loaders[id] ?? fail('Jeu inconnu')
  return (cache[id] ??= (await load()).default)
}
