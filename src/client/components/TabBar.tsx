import { Gamepad2, Settings, User, Users } from 'lucide-react'
import { motion } from 'motion/react'
import { NavLink } from 'react-router'
import { cn } from '@/lib/utils'

const TABS = [
  { to: '', label: 'Jouer', Icon: Gamepad2 },
  { to: 'salon', label: 'Salon', Icon: Users },
  { to: 'profil', label: 'Profil', Icon: User },
  { to: 'reglages', label: 'Réglages', Icon: Settings },
]

/** Floating bottom navigation: a rounded bar hovering over the page, the current tab in a sliding pill.
 *  `base` is "" in single-phone mode, "/r/CODE" inside an online room. */
export function TabBar({ base }: { base: string }) {
  return (
    <nav
      aria-label="Navigation"
      className="fixed inset-x-0 bottom-0 z-30 px-4 pb-[max(env(safe-area-inset-bottom),0.75rem)]"
    >
      <ul className="mx-auto flex max-w-md gap-1 rounded-[2rem] bg-card p-1.5 shadow-[0_12px_32px_-12px_rgb(0_0_0/0.35),0_2px_6px_-2px_rgb(0_0_0/0.12)] ring-1 ring-border">
        {TABS.map(({ to, label, Icon }) => (
          <li key={label} className="flex-1">
            <NavLink
              to={to ? `${base}/${to}` : base || '/'}
              end
              className={({ isActive }) =>
                cn(
                  'relative flex h-14 flex-col items-center justify-center gap-0.5 rounded-[1.6rem] text-[12px] font-semibold transition-colors duration-150',
                  isActive ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="tab-pill"
                      transition={{ type: 'spring', stiffness: 500, damping: 36 }}
                      className="absolute inset-0 rounded-[1.6rem] bg-primary"
                    />
                  )}
                  <motion.span whileTap={{ scale: 0.88 }} className="relative flex flex-col items-center gap-0.5">
                    <Icon className="size-6" strokeWidth={isActive ? 2.2 : 1.8} aria-hidden />
                    {label}
                  </motion.span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
