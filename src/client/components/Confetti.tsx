import { motion, useReducedMotion } from 'motion/react'
import { useMemo } from 'react'
import { COLORS } from '@/lib/colors'

/** One burst of confetti falling over the screen (end-of-game celebration). */
export function Confetti({ count = 60 }: { count?: number }) {
  const reduce = useReducedMotion()
  const bits = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x: Math.random() * 100,
        drift: (Math.random() - 0.5) * 160,
        delay: Math.random() * 0.4,
        dur: 1.8 + Math.random() * 1.4,
        spin: (Math.random() - 0.5) * 900,
        color: COLORS[i % COLORS.length],
        w: 6 + Math.random() * 6,
        round: Math.random() < 0.3,
      })),
    [count],
  )
  if (reduce) return null
  return (
    <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden" aria-hidden>
      {bits.map((b, i) => (
        <motion.span
          key={i}
          className="absolute top-0"
          style={{ left: `${b.x}%`, width: b.w, height: b.round ? b.w : b.w * 1.6, background: b.color, borderRadius: b.round ? '50%' : 2 }}
          initial={{ y: -40, x: 0, rotate: 0, opacity: 1 }}
          animate={{ y: '105vh', x: b.drift, rotate: b.spin, opacity: [1, 1, 0] }}
          transition={{ duration: b.dur, delay: b.delay, ease: [0.2, 0.6, 0.4, 1] }}
        />
      ))}
    </div>
  )
}
