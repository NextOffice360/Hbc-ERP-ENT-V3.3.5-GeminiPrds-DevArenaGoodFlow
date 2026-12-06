import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { db } from './db'
import { emit } from './events'
import { DEFAULT_POLICIES, mergePolicies, setPath, type Policies } from './policies'
import type { Role } from './schemas'

interface PoliciesCtx { policies: Policies; loaded: boolean; set: (path: string, value: unknown) => Promise<void>; replace: (p: Policies) => Promise<void>; reset: () => Promise<void>; dirtyPaths: string[] }
const Ctx = createContext<PoliciesCtx | null>(null)
const KEY = 'policies'

/** Live Owner policies from Dexie (table `policies`), merged over hybrid defaults. Every screen reads through usePolicies(). */
export function PoliciesProvider({ children }: { children: ReactNode }) {
  const [policies, setPolicies] = useState<Policies>(DEFAULT_POLICIES)
  const [loaded, setLoaded] = useState(false)
  const [dirtyPaths, setDirty] = useState<string[]>([])
  const latest = useRef(policies); latest.current = policies
  useEffect(() => {
    let alive = true
    db.policies.get(KEY).then((row) => { if (alive) { setPolicies(mergePolicies(row?.value)); setLoaded(true) } }).catch(() => alive && setLoaded(true))
    const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('hbc-erp') : null
    const onMsg = (m: MessageEvent<{ event?: { type: string } }>) => { if (m.data?.event?.type === 'policies.changed') db.policies.get(KEY).then((row) => alive && setPolicies(mergePolicies(row?.value))) }
    bc?.addEventListener('message', onMsg)
    return () => { alive = false; bc?.removeEventListener('message', onMsg); bc?.close() }
  }, [])
  const persist = useCallback(async (next: Policies) => { setPolicies(next); await db.policies.put({ key: KEY, value: { ...next, version: (next.version ?? 1) } }); emit({ type: 'policies.changed' }) }, [])
  const set = useCallback(async (path: string, value: unknown) => { const next = mergePolicies(setPath(latest.current, path, value)); setDirty((d) => [...new Set([...d, path])].slice(-20)); await persist(next) }, [persist])
  const replace = useCallback(async (p: Policies) => persist(mergePolicies(p)), [persist])
  const reset = useCallback(async () => { await db.policies.delete(KEY); setPolicies(DEFAULT_POLICIES); setDirty([]); emit({ type: 'policies.changed' }) }, [])
  const value = useMemo<PoliciesCtx>(() => ({ policies, loaded, set, replace, reset, dirtyPaths }), [policies, loaded, set, replace, reset, dirtyPaths])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
export function usePolicies(): PoliciesCtx { const c = useContext(Ctx); if (!c) throw new Error('usePolicies must be used inside <PoliciesProvider>'); return c }
export function usePoliciesOptional(): PoliciesCtx | null { return useContext(Ctx) }
/** Hidden Sensitive Fields for a role (Owner-editable matrix). */
export function useHiddenFields(role: Role): Set<string> { const { policies } = usePolicies(); return useMemo(() => new Set(policies.hiddenFields[role] ?? []), [policies.hiddenFields, role]) }
export function useFeature(flag: string): boolean { const { policies } = usePolicies(); return policies.features[flag] !== false }
