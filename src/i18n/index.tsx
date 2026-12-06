import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { STRINGS } from './strings'
import { useTheme } from '@/theme/ThemeProvider'
import { db } from '@/services/db'
import { useLiveQuery } from '@/lib/hooks'
import type { Lang } from '@/theme/tokens'
import { cx } from '@/lib/format'

export type LabelOverride = { en?: string; ur?: string; roman?: string }
export type LabelOverrides = Record<string, LabelOverride>

/* Runtime detection of dictionary gaps (RAW-16 §8): any dotted key a screen asks for that is not in STRINGS or the overrides is remembered for Power Panel → Labels → “New keys”. */
const missingKeys = new Set<string>(); const missingSubs = new Set<() => void>(); let missingScheduled = false
export function noteMissingLabel(key: string) { if (missingKeys.has(key)) return; missingKeys.add(key); if (!missingScheduled) { missingScheduled = true; queueMicrotask(() => { missingScheduled = false; missingSubs.forEach((f) => f()) }) } }
export function useMissingLabelKeys(): string[] { const [, force] = useState(0); useEffect(() => { const f = () => force((n) => n + 1); missingSubs.add(f); return () => { missingSubs.delete(f) } }, []); return [...missingKeys].sort() }

export function tr(key: string, lang: Lang, overrides: LabelOverrides = {}, fallback?: string): string {
  const base = STRINGS[key]
  const ov = overrides[key]
  if (!base && !ov && /^[a-z0-9]+(\.[A-Za-z0-9_-]+)+$/.test(key)) noteMissingLabel(key)
  const en = ov?.en ?? base?.en ?? fallback ?? key
  const ur = ov?.ur ?? base?.ur ?? en
  const roman = ov?.roman ?? base?.roman ?? en
  switch (lang) {
    case 'ur': return ur
    case 'roman': return roman
    case 'bi': return en === ur ? en : `${en} · ${ur}`
    default: return en
  }
}

/** Owner label overrides (Power Panel → Labels & Terminology) — live from Dexie. */
export function useLabelOverrides(): LabelOverrides {
  return useLiveQuery(async () => ((await db.prefs.get('labels'))?.value as LabelOverrides | undefined) ?? {}, [], {})
}

/** `t('f.sku')` resolves overrides → base dictionary → fallback, in the active language mode. */
export function useT() {
  const lang = useTheme().prefs.lang
  const overrides = useLabelOverrides()
  return useCallback((key: string, fallback?: string) => tr(key, lang, overrides, fallback), [lang, overrides])
}

/** Numbers / codes always render LTR with tabular digits, even inside RTL Urdu text. */
export const Num = ({ children, className, title }: { children: ReactNode; className?: string; title?: string }) => (
  <bdi dir="ltr" className={cx('num', className)} title={title}>{children}</bdi>
)
