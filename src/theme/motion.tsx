import { LazyMotion, MotionConfig, domAnimation, useReducedMotion } from 'motion/react'
import type { ReactNode } from 'react'
import { useTheme } from './ThemeProvider'
import { DEFAULT_TIMINGS, effectiveTimings, type MotionEvent, type MotionPolicy, type TimingKey } from './tokens'

/**
 * Motion policy: Framer Motion LazyMotion + domAnimation (tiny bundle). One timing table (ms at 100 % speed) drives every
 * transition — drawers, modals, menus, panels, expand/collapse, off-canvas, scale/fade, toasts — through `useMotionPolicy().durations`
 * (seconds) for Framer and `--hbc-dur-*` CSS variables for CSS animations. The Speed slider multiplies all of them (200 % = half the
 * time); 0 % intensity switches the glow edges off; reduced motion (when honoured) collapses every duration to ~0.
 */
export type Durations = Record<TimingKey, number> & { fast: number; base: number; slow: number; /** Closing transitions: capped at EXIT_CAP_S so Esc / X / backdrop always feel instant, even at 20 % speed. */ exit: Record<TimingKey, number> }
export const EXIT_CAP_S = 0.45
export function durationsFor(m: MotionPolicy, reduced: boolean): Durations {
  const ms = effectiveTimings(m)
  const s = (v: number) => (reduced ? 0.001 : Math.min(2, v / 1000))
  const d = Object.fromEntries(Object.entries(ms).map(([k, v]) => [k, s(v)])) as Record<TimingKey, number>
  const exit = Object.fromEntries(Object.entries(d).map(([k, v]) => [k, Math.min(EXIT_CAP_S, v)])) as Record<TimingKey, number>
  return { ...d, fast: s(ms.scale * 0.75), base: s(ms.panel), slow: s(ms.panel * 1.6), exit }
}
export function MotionPolicyProvider({ children }: { children: ReactNode }) {
  const { prefs } = useTheme()
  const reducedPref = useReducedMotion()
  const reduced = !!(prefs.motion.respectReducedMotion && reducedPref)
  const d = durationsFor(prefs.motion, reduced)
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion={prefs.motion.respectReducedMotion ? 'user' : 'never'} transition={{ duration: d.panel, ease: [0.2, 0.8, 0.2, 1] }}>
        {children}
      </MotionConfig>
    </LazyMotion>
  )
}

export function useMotionPolicy() {
  const { prefs, setMotion, setMotionEvent } = useTheme()
  const reducedPref = useReducedMotion()
  const reduced = !!(prefs.motion.respectReducedMotion && reducedPref)
  const enabled = (ev: MotionEvent) => prefs.motion.intensity > 0 && prefs.motion.events[ev] !== false
  /** Class names for an activity-aware edge on a block/card/row/badge — empty string when policy disables it. */
  const edge = (ev: MotionEvent, active = true, tone: 'live' | 'warn' | 'success' = 'live') => (active && enabled(ev) ? (tone === 'live' ? 'edge-live' : `edge-live edge-${tone}`) : '')
  const setTiming = (k: TimingKey, ms: number) => setMotion({ timings: { ...DEFAULT_TIMINGS, ...(prefs.motion.timings ?? {}), [k]: Math.max(0, Math.min(2000, Math.round(ms))) } })
  return { policy: prefs.motion, setMotion, setMotionEvent, setTiming, enabled, edge, reduced, durations: durationsFor(prefs.motion, reduced), timingsMs: effectiveTimings(prefs.motion) }
}

/** Shared enter/exit presets for drawers, sheets and bars. */
export const presets = {
  drawerEnd: { initial: { x: 32, opacity: 0 }, animate: { x: 0, opacity: 1 }, exit: { x: 32, opacity: 0 } },
  drawerStart: { initial: { x: -32, opacity: 0 }, animate: { x: 0, opacity: 1 }, exit: { x: -32, opacity: 0 } },
  sheet: { initial: { y: 24, opacity: 0 }, animate: { y: 0, opacity: 1 }, exit: { y: 24, opacity: 0 } },
  fade: { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } },
  pop: { initial: { opacity: 0, scale: 0.98, y: 4 }, animate: { opacity: 1, scale: 1, y: 0 }, exit: { opacity: 0, scale: 0.98, y: 4 } },
  bar: { initial: { y: 16, opacity: 0 }, animate: { y: 0, opacity: 1 }, exit: { y: 16, opacity: 0 } },
}
