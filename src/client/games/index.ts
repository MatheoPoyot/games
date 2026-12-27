import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import type { GameProps } from './types'

export const UIS: Record<string, LazyExoticComponent<ComponentType<GameProps<any>>>> = {
  marathon: lazy(() => import('./marathon')),
  quitte: lazy(() => import('./quitte')),
  classement: lazy(() => import('./classement')),
  proces: lazy(() => import('./proces')),
  roue: lazy(() => import('./roue')),
  pitch: lazy(() => import('./pitch')),
  jauge: lazy(() => import('./jauge')),
  copain: lazy(() => import('./copain')),
  compte: lazy(() => import('./compte')),
  miroir: lazy(() => import('./miroir')),
  pilepoil: lazy(() => import('./pilepoil')),
  telepathie: lazy(() => import('./telepathie')),
  bombe: lazy(() => import('./bombe')),
  petitbac: lazy(() => import('./petitbac')),
  intrus: lazy(() => import('./intrus')),
  loup: lazy(() => import('./loup')),
}
