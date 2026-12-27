import { useAnimations, useGLTF } from '@react-three/drei'
import { Canvas, useFrame } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import type { Group } from 'three'
import { ROLE, type RoleId } from '@shared/content/loup.ts'
import { Crash } from '@/components/Crash'
import { cn } from '@/lib/utils'
import { RoleCard } from './loup-card'

/** Draco decoder served by the app itself (copied from three/examples/jsm/libs/draco/gltf): works offline. */
const DRACO = '/draco/'
const url = (role: string) => `/loup/${role}.glb`

const WEBGL = (() => {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
})()

let gyroAsked = false
/** iOS only grants device orientation after a tap. */
function askGyro() {
  if (gyroAsked) return
  gyroAsked = true
  const D = (globalThis as any).DeviceOrientationEvent
  if (typeof D?.requestPermission === 'function') D.requestPermission().catch(() => {})
}

type Tilt = RefObject<{ x: number; y: number }>

function Model({ role, flipped, intro, tilt, onReady }: { role: RoleId | 'capitaine'; flipped: boolean; intro: boolean; tilt: Tilt; onReady(): void }) {
  const { scene, animations } = useGLTF(url(role), DRACO)
  const object = useMemo(() => scene.clone(true), [scene]) // the same card may be shown twice at once
  const ref = useRef<Group>(null)
  const { actions, names } = useAnimations(animations, ref)
  const born = useRef(performance.now())
  useEffect(() => {
    const a = actions[names[0]]
    a?.reset().play()
    onReady()
    return () => void a?.stop()
  }, [actions, names, onReady])
  useFrame((state, dt) => {
    const g = ref.current
    if (!g) return
    const k = Math.min(1, dt * 5)
    const t = tilt.current
    g.rotation.y += ((flipped ? 0 : Math.PI) + t.y - g.rotation.y) * k
    g.rotation.x += (t.x - g.rotation.x) * k
    const p = intro ? Math.min(1, (performance.now() - born.current) / 1100) : 1
    const e = 1 - (1 - p) ** 3 // the deal: the card flies in spinning, then floats
    g.position.set(-3.5 * (1 - e), 2.5 * (1 - e) + Math.sin(state.clock.elapsedTime * 1.3) * 0.04 * e, -8 * (1 - e))
    g.rotation.z = (1 - e) * Math.PI * 3
  })
  return <primitive ref={ref} object={object} />
}

/** A role card in 3D: plays its animation, turns over, follows the finger or the phone's tilt. */
export function Card3D({ role, flipped = true, intro = false, className, onClick, label }: { role: RoleId | 'capitaine'; flipped?: boolean; intro?: boolean; className?: string; onClick?(): void; label?: string }) {
  const tilt = useRef({ x: 0, y: 0 })
  const [ready, setReady] = useState(false)
  const onReady = useMemo(() => () => setReady(true), [])
  useEffect(() => {
    const h = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return
      const clamp = (v: number) => Math.max(-1, Math.min(1, v))
      tilt.current = { x: clamp((e.beta - 45) / 45) * 0.25, y: clamp(e.gamma / 45) * 0.35 }
    }
    window.addEventListener('deviceorientation', h)
    return () => window.removeEventListener('deviceorientation', h)
  }, [])
  const camp = role === 'capitaine' ? 'village' : ROLE[role].camp
  const fallback = <RoleCard role={role === 'capitaine' ? null : role} flipped={flipped} size="lg" />
  if (!WEBGL) return <div onClick={onClick}>{fallback}</div>
  return (
    <div
      role={onClick ? 'button' : 'img'}
      aria-label={label ?? (flipped && role !== 'capitaine' ? ROLE[role].name : 'Carte cachée')}
      className={cn('relative aspect-[5/7] w-56 shrink-0 touch-pan-y select-none', className)}
      onClick={() => {
        askGyro()
        onClick?.()
      }}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        tilt.current = { x: ((e.clientY - r.top) / r.height - 0.5) * 0.45, y: ((e.clientX - r.left) / r.width - 0.5) * 0.6 }
      }}
      onPointerLeave={() => (tilt.current = { x: 0, y: 0 })}
    >
      {/* no 3D (old phone, lost network): the flat card stays, the game goes on */}
      {!ready && <div className="absolute inset-0 flex justify-center">{fallback}</div>}
      <Crash fallback={null}>
      <Canvas camera={{ position: [0, 0, 9], fov: 25 }} dpr={[1, 2]} gl={{ antialias: true, alpha: true }} style={{ position: 'absolute', inset: 0 }}>
        <ambientLight intensity={0.45} />
        <directionalLight position={[-3, 4, 5]} intensity={2.2} color="#ffe2c4" />
        <directionalLight position={[3, -1, 4]} intensity={0.7} color="#8fa8ff" />
        <pointLight position={[0, 0.3, -0.2]} intensity={1.5} color={camp === 'loups' ? '#ff3020' : '#4070ff'} />
        <Sweep />
        <Suspense fallback={null}>
          <Model role={role} flipped={flipped} intro={intro} tilt={tilt} onReady={onReady} />
        </Suspense>
      </Canvas>
      </Crash>
    </div>
  )
}

/** A light passing slowly across the card: the iron and the eyes catch it. */
function Sweep() {
  const ref = useRef<any>(null)
  useFrame((s) => ref.current?.position.set(Math.sin(s.clock.elapsedTime * 0.7) * 3, 1.5, 3))
  return <pointLight ref={ref} intensity={10} color="#fff1d6" />
}

/** Face down first, then turns over (a vision, a death). */
export function RevealCard({ role, className, delay = 500 }: { role: RoleId; className?: string; delay?: number }) {
  const [on, setOn] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setOn(true), delay)
    return () => clearTimeout(t)
  }, [delay])
  return <Card3D role={role} flipped={on} className={className} />
}

export const preloadCard = (role: RoleId) => useGLTF.preload(url(role), DRACO)
