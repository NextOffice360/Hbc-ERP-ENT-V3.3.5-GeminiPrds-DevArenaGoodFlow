import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { db } from '@/services/db'
import { usePoliciesOptional } from '@/services/policiesContext'
import { useErpOptional } from '@/services/ErpContext'
import { hexToTriplet } from '@/lib/color'
import { setMobileBreakpoint } from '@/lib/hooks'
import { configureAudio } from '@/lib/sound'
import { DEFAULT_THEME, DEFAULT_UI, LANGS, SHELLS, SKINS, toCssVars, type BuiltInSkin, type CustomSkin, type Lang, type Mode, type MotionPolicy, type Palette, type Shell, type Skin, type SkinDef, type ThemePrefs, type UiTokens } from './tokens'

interface ThemeCtx {
  prefs: ThemePrefs; resolvedMode: 'light' | 'dark'; dir: 'ltr' | 'rtl'; loaded: boolean
  /** Built-in + Owner custom skins, resolved for the current prefs. */
  skins: SkinDef[]; activeSkin: SkinDef; palette: Palette
  setSkin: (s: Skin) => void; setShell: (s: Shell) => void; setMode: (m: Mode) => void; setLang: (l: Lang) => void
  setMotion: (patch: Partial<MotionPolicy>) => void; setMotionEvent: (ev: keyof MotionPolicy['events'], on: boolean) => void
  setUi: (patch: Partial<UiTokens>) => void; setPrefs: (p: ThemePrefs) => void; reset: () => void
  /** Owner-locked token paths (non-owners cannot change them); `isLocked('skin')`, `isLocked('ui.density')` */
  isLocked: (path: string) => boolean
}
const Ctx = createContext<ThemeCtx | null>(null)
const LS_KEY = 'hbc.theme'
const PREF_KEY = 'theme'

function normalise(raw: Partial<ThemePrefs> | null | undefined, base: ThemePrefs = DEFAULT_THEME): ThemePrefs {
  if (!raw) return base
  return { ...base, ...raw, motion: { ...base.motion, ...(raw.motion ?? {}), events: { ...base.motion.events, ...(raw.motion?.events ?? {}) }, timings: { ...(base.motion.timings ?? {}), ...(raw.motion?.timings ?? {}) } }, ui: { ...base.ui, ...(raw.ui ?? {}) } }
}
function readLocal(): Partial<ThemePrefs> | null { try { const raw = localStorage.getItem(LS_KEY); return raw ? (JSON.parse(raw) as Partial<ThemePrefs>) : null } catch { return null } }
const customToDef = (c: CustomSkin): SkinDef => ({ id: `custom:${c.id}`, name: c.name, label: c.name, swatch: c.swatch, group: 'custom', light: c.light, dark: c.dark })

/** Applies data-attributes + runtime CSS variables on <html>; persists to Dexie (device pref) with a localStorage mirror for first paint. Owner defaults and locks come from policies. */
export function ThemeProvider({ children, initial }: { children: ReactNode; initial?: Partial<ThemePrefs> }) {
  const policies = usePoliciesOptional()
  const ownerDefaults = policies?.policies.theme?.defaults as Partial<ThemePrefs> | undefined
  const locks = policies?.policies.theme?.locks ?? []
  const customSkins = (policies?.policies.theme?.customSkins ?? []) as unknown as CustomSkin[]
  const role = useErpOptional()?.session.role
  const [prefs, setPrefsState] = useState<ThemePrefs>(() => normalise({ ...readLocal(), ...initial }))
  const [loaded, setLoaded] = useState(false)
  const [systemDark, setSystemDark] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches)

  useEffect(() => {
    let alive = true
    db.prefs.get(PREF_KEY).then((row) => {
      if (!alive) return
      if (row?.value) setPrefsState((p) => normalise(row.value as Partial<ThemePrefs>, p))
      else if (ownerDefaults) setPrefsState((p) => normalise(ownerDefaults, p))
    }).catch(() => undefined).finally(() => alive && setLoaded(true))
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const fn = () => setSystemDark(mq.matches)
    mq.addEventListener('change', fn)
    return () => { alive = false; mq.removeEventListener('change', fn) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const skins = useMemo<SkinDef[]>(() => [...Object.values(SKINS), ...customSkins.map(customToDef)], [customSkins])
  const activeSkin = useMemo(() => skins.find((s) => s.id === prefs.skin) ?? SKINS[DEFAULT_THEME.skin as BuiltInSkin], [skins, prefs.skin])
  const resolvedMode: 'light' | 'dark' = prefs.mode === 'system' ? (systemDark ? 'dark' : 'light') : prefs.mode
  const palette = resolvedMode === 'dark' ? activeSkin.dark : activeSkin.light
  const dir = LANGS.find((l) => l.id === prefs.lang)?.dir ?? 'ltr'

  useEffect(() => {
    const el = document.documentElement
    const shell = SHELLS[prefs.shell]
    const vars = toCssVars(palette, shell, prefs.motion, prefs.ui)
    for (const [k, v] of Object.entries(vars)) el.style.setProperty(k, v)
    el.dataset.skin = prefs.skin; el.dataset.shell = prefs.shell; el.dataset.mode = resolvedMode; el.dataset.lang = prefs.lang
    el.dataset.anim = prefs.motion.intensity === 0 ? 'off' : 'on'; el.dataset.animReduced = prefs.motion.respectReducedMotion ? 'respect' : 'ignore'
    const u = prefs.ui
    el.dataset.density = u.density; el.dataset.grid = u.tableGrid; el.dataset.card = u.cardStyle; el.dataset.btn = u.buttonShape; el.dataset.scrollbar = u.scrollbar; el.dataset.labels = u.labelStyle; el.dataset.acrylic = u.acrylic ? 'on' : 'off'; el.dataset.sounds = u.sounds; el.dataset.elevation = u.elevation; el.dataset.font = u.font
    el.dataset.btnw = u.buttonWeight ?? 'soft'; el.dataset.input = u.inputStyle ?? 'outlined'; el.dataset.bg = u.bgGradient ?? 'none'; el.dataset.sticky = (u.stickyHeaders ?? true) ? 'on' : 'off'; el.dataset.thead = u.tableHead ?? 'muted'; el.dataset.focus = u.focusStyle ?? 'ring'
    setMobileBreakpoint(u.mobileBreakpoint ?? 767)
    const sc = (policies?.policies.ux?.statusColors ?? {}) as Record<string, string>
    const fallback: Record<string, string> = { critical: palette.danger, warning: palette.warning, success: palette.success, info: palette.info, new: palette.primary, changed: palette.accent, notice: palette.muted, important: palette.warning }
    const st = (policies?.policies.ux?.statusStyles ?? {}) as Record<string, { fg?: string; bg?: string; border?: string; icon?: string; bgAlpha?: number; borderAlpha?: number }>
    const trip = (hex: string | undefined, dflt: string) => (hex && /^#?[0-9a-f]{6}$/i.test(hex) ? hexToTriplet(hex) : dflt)
    for (const k of Object.keys(fallback)) {
      const base = trip(sc[k], fallback[k]!); const s = st[k] ?? {}
      el.style.setProperty(`--hbc-status-${k}`, base)
      el.style.setProperty(`--hbc-status-${k}-fg`, trip(s.fg, base)); el.style.setProperty(`--hbc-status-${k}-bg`, trip(s.bg, base)); el.style.setProperty(`--hbc-status-${k}-border`, trip(s.border, base)); el.style.setProperty(`--hbc-status-${k}-icon`, trip(s.icon, trip(s.fg, base)))
      el.style.setProperty(`--hbc-status-${k}-bg-a`, String(((s.bgAlpha ?? 14) / 100).toFixed(2))); el.style.setProperty(`--hbc-status-${k}-border-a`, String(((s.borderAlpha ?? 0) / 100).toFixed(2)))
    }
    configureAudio(policies?.policies.audio as Parameters<typeof configureAudio>[0])
    el.dataset.tooltipDelay = String(policies?.policies.ux?.tooltipDelayMs ?? 350)
    el.dataset.ctxmenu = policies?.policies.ux?.contextMenus === false ? 'off' : 'on'; el.dataset.sheets = policies?.policies.ux?.touchSheets === false ? 'off' : 'on'; el.dataset.hideEmptyTabs = policies?.policies.ux?.hideEmptyTabs === false ? 'off' : 'on'; el.dataset.collapseEmpty = policies?.policies.ux?.collapseEmptyBlocks === false ? 'off' : 'on'; el.dataset.quickpeek = policies?.policies.ux?.quickPeek === false ? 'off' : 'on'
    el.dir = dir; el.lang = prefs.lang === 'ur' ? 'ur' : 'en'
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', `rgb(${palette.bg})`)
    try { localStorage.setItem(LS_KEY, JSON.stringify(prefs)) } catch { /* quota */ }
    if (loaded) db.prefs.put({ key: PREF_KEY, value: prefs }).catch(() => undefined)
  }, [prefs, resolvedMode, dir, loaded, palette, policies?.policies.ux, policies?.policies.audio, policies?.policies.notifications])

  const isLocked = useCallback((path: string) => locks.includes(path) && role !== 'owner', [locks, role])
  const patch = useCallback((fn: (p: ThemePrefs) => ThemePrefs) => setPrefsState(fn), [])
  const value = useMemo<ThemeCtx>(() => ({
    prefs, resolvedMode, dir, loaded, skins, activeSkin, palette,
    setSkin: (skin) => { if (!isLocked('skin')) patch((p) => ({ ...p, skin })) }, setShell: (shell) => { if (!isLocked('shell')) patch((p) => ({ ...p, shell })) }, setMode: (mode) => { if (!isLocked('mode')) patch((p) => ({ ...p, mode })) }, setLang: (lang) => patch((p) => ({ ...p, lang })),
    setMotion: (m) => patch((p) => ({ ...p, motion: { ...p.motion, ...m } })), setMotionEvent: (ev, on) => patch((p) => ({ ...p, motion: { ...p.motion, events: { ...p.motion.events, [ev]: on } } })),
    setUi: (u) => patch((p) => { const next = { ...p.ui }; for (const [k, v] of Object.entries(u)) if (!isLocked(`ui.${k}`)) (next as Record<string, unknown>)[k] = v; return { ...p, ui: next } }),
    setPrefs: (np) => setPrefsState(normalise(np)), reset: () => setPrefsState(normalise(ownerDefaults ?? null, { ...DEFAULT_THEME, ui: { ...DEFAULT_UI } })),
    isLocked,
  }), [prefs, resolvedMode, dir, loaded, skins, activeSkin, palette, patch, isLocked, ownerDefaults])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useTheme(): ThemeCtx {
  const c = useContext(Ctx)
  if (!c) throw new Error('useTheme must be used inside <ThemeProvider>')
  return c
}
