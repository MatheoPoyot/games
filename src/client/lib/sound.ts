import { K, load, store } from './store'

let ctx: AudioContext | null = null
let muted = load<boolean>(K.mute, false)

/** Browsers only allow sound after a tap: create/resume the context on any tap. */
function audio(): AudioContext | null {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    return ctx
  } catch {
    return null
  }
}
if (typeof document !== 'undefined') document.addEventListener('pointerdown', () => audio(), { passive: true })

export const isMuted = () => muted
export function setMuted(v: boolean) {
  muted = v
  store(K.mute, v)
}

export function tick(high: boolean) {
  const c = audio()
  if (!c || muted) return
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = 'square'
  o.frequency.value = high ? 1400 : 1000
  g.gain.setValueAtTime(0.06, c.currentTime)
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.05)
  o.connect(g).connect(c.destination)
  o.start()
  o.stop(c.currentTime + 0.06)
}

export function explosion() {
  const c = audio()
  if (!c || muted) return
  const len = c.sampleRate * 1.2
  const buf = c.createBuffer(1, len, c.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2
  const src = c.createBufferSource()
  const f = c.createBiquadFilter()
  const g = c.createGain()
  src.buffer = buf
  f.type = 'lowpass'
  f.frequency.value = 700
  g.gain.value = 0.9
  src.connect(f).connect(g).connect(c.destination)
  src.start()
}
