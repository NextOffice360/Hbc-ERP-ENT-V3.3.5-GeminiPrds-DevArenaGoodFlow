import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider, keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ErpAdapter, HealthInfo, ListQuery } from './adapter'
import { qk } from './adapter'
import type { Role, SavedView, Shift } from './schemas'
import { db } from './db'
import { on } from './events'
import { useLiveQuery } from '@/lib/hooks'
import { usePolicies } from './policiesContext'
import type { OpCtx } from './core/ops'
import { can, DEMO_USERS, type Permission } from './permissions'
import type { Commands } from './commands'

export interface ErpSession { role: Role; userName: string; userId?: string; branchId: string; deviceId: string; loggedIn: boolean }
const deviceId = () => { let id = localStorage.getItem('hbc.deviceId'); if (!id) { id = 'WEB-' + Math.random().toString(36).slice(2, 8).toUpperCase(); localStorage.setItem('hbc.deviceId', id) } return id }
const DEFAULT_SESSION: ErpSession = { role: 'owner', userName: DEMO_USERS.owner, userId: 'usr-owner', branchId: 'main', deviceId: 'WEB', loggedIn: false }

interface ErpCtxValue {
  adapter: ErpAdapter; commands: Commands; online: boolean; forcedOffline: boolean; setOnline: (v: boolean) => void; session: ErpSession; setSession: (p: Partial<ErpSession>) => void
  ready: boolean; health: HealthInfo | null; error: string | null; can: (p: Permission) => boolean; openShift: Shift | null; gateOpen: boolean; ctx: () => OpCtx
}
const Ctx = createContext<ErpCtxValue | null>(null)

/** Hosts the swappable adapter, TanStack Query client, session, connectivity, the live Shop gate and the bound command bus. */
export function ErpProvider({ adapter, children }: { adapter: ErpAdapter; children: ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, gcTime: 10 * 60_000, retry: 1, refetchOnWindowFocus: false, networkMode: 'offlineFirst' }, mutations: { networkMode: 'offlineFirst' } } }))
  const [online, setOnlineState] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true))
  const [forcedOffline, setForcedOffline] = useState(() => localStorage.getItem('hbc.forcedOffline') === '1')
  const [session, setSessionState] = useState<ErpSession>(() => ({ ...DEFAULT_SESSION, deviceId: deviceId() }))
  const [ready, setReady] = useState(false)
  const [health, setHealth] = useState<HealthInfo | null>(null)
  const [error, setError] = useState<string | null>(null)
  const { policies } = usePolicies()
  const effectiveOnline = online && !forcedOffline
  const openShift = useLiveQuery(() => db.shifts.where('branchId').equals(session.branchId).filter((s) => s.status === 'open').first().then((s) => s ?? null), [session.branchId, ready], null)

  // live caller context for the command bus
  const latest = useRef<OpCtx>({ user: session.userName, role: session.role, branchId: session.branchId, deviceId: session.deviceId, online: effectiveOnline, policies })
  latest.current = { user: session.userName, role: session.role, branchId: session.branchId, deviceId: session.deviceId, online: effectiveOnline, policies }
  const ctx = useCallback(() => latest.current, [])
  useEffect(() => { adapter.setContext(ctx) }, [adapter, ctx])
  useEffect(() => { document.documentElement.dataset.role = session.role }, [session.role])

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const saved = await adapter.prefs.get<Partial<ErpSession> | null>('session', null)
        if (saved && alive) setSessionState((s) => ({ ...s, ...saved, deviceId: s.deviceId }))
        await adapter.init()
        const h = await adapter.health()
        if (alive) { setHealth(h); setReady(true) }
        adapter.sync.start(() => latest.current.online)
      } catch (e) { if (alive) { setError(e instanceof Error ? e.message : String(e)); setReady(true) } }
    })()
    const onl = () => setOnlineState(true), off = () => setOnlineState(false)
    window.addEventListener('online', onl); window.addEventListener('offline', off)
    // invalidate TanStack caches when any domain entity changes (local writes, other tabs, pop-outs, sync)
    const unsub = on('changed', (e) => { if (e.type !== 'changed') return; const map: Record<string, readonly string[]> = { products: qk.products.all, customers: qk.customers.all, suppliers: qk.suppliers.all, branches: qk.branches }; const key = map[e.entity]; if (key) client.invalidateQueries({ queryKey: key }) })
    return () => { alive = false; window.removeEventListener('online', onl); window.removeEventListener('offline', off); unsub(); adapter.sync.stop() }
  }, [adapter, client])

  const setSession = useCallback((p: Partial<ErpSession>) => setSessionState((s) => { const n = { ...s, ...p }; adapter.prefs.set('session', n).catch(() => undefined); return n }), [adapter])
  const setOnline = useCallback((v: boolean) => { setForcedOffline(!v); localStorage.setItem('hbc.forcedOffline', v ? '0' : '1'); if (v) window.setTimeout(() => { void adapter.sync.flush() }, 50) }, [adapter])
  const value = useMemo<ErpCtxValue>(() => ({ adapter, commands: adapter.commands, online: effectiveOnline, forcedOffline, setOnline, session, setSession, ready, health, error, can: (p) => can(session.role, p), openShift, gateOpen: !!openShift, ctx }), [adapter, effectiveOnline, forcedOffline, setOnline, session, setSession, ready, health, error, openShift, ctx])
  return <QueryClientProvider client={client}><Ctx.Provider value={value}>{children}</Ctx.Provider></QueryClientProvider>
}

export function useErp(): ErpCtxValue { const c = useContext(Ctx); if (!c) throw new Error('useErp must be used inside <ErpProvider>'); return c }
/** Same as useErp but returns null outside a provider (lets leaf primitives degrade gracefully in isolation). */
export function useErpOptional(): ErpCtxValue | null { return useContext(Ctx) }
export const useCommands = () => useErp().commands
/** Is this gated action currently allowed? Returns the reason when not. */
export function useGate(action: string): { allowed: boolean; reason?: string } { const { gateOpen } = useErp(); const { policies } = usePolicies(); const blocked = policies.shift.blockedWhenClosed.includes(action) && !gateOpen; return blocked ? { allowed: false, reason: 'Shop is closed — open a shift first' } : { allowed: true } }

/* ───────── Data hooks (TanStack Query v5) ───────── */
export function useProductsPage(q: ListQuery, enabled = true) { const { adapter, ready } = useErp(); return useQuery({ queryKey: qk.products.list(q), queryFn: () => adapter.products.list(q), placeholderData: keepPreviousData, enabled: enabled && ready }) }
export function useAllProducts() { const { adapter, ready } = useErp(); return useQuery({ queryKey: qk.products.every, queryFn: () => adapter.products.all(), enabled: ready, staleTime: 60_000 }) }
export function useProduct(sku: string | null) { const { adapter, ready } = useErp(); return useQuery({ queryKey: qk.products.detail(sku ?? ''), queryFn: () => adapter.products.get(sku!), enabled: ready && !!sku }) }
export function useProductSearch(q: string, limit = 30, enabled = true) { const { adapter, ready } = useErp(); return useQuery({ queryKey: qk.products.search(q, limit), queryFn: () => adapter.products.search(q, limit), enabled: ready && enabled, placeholderData: keepPreviousData, staleTime: 15_000 }) }
export function useProductFacets() { const { adapter, ready } = useErp(); return useQuery({ queryKey: qk.products.facets, queryFn: () => adapter.products.facets(), enabled: ready, staleTime: 5 * 60_000 }) }
export function useCustomerSearch(q: string, limit = 30, enabled = true) { const { adapter, ready } = useErp(); return useQuery({ queryKey: qk.customers.search(q, limit), queryFn: () => adapter.customers.search(q, limit), enabled: ready && enabled, placeholderData: keepPreviousData }) }
export function useCustomersPage(q: ListQuery, enabled = true) { const { adapter, ready } = useErp(); return useQuery({ queryKey: qk.customers.list(q), queryFn: () => adapter.customers.list(q), placeholderData: keepPreviousData, enabled: enabled && ready }) }
export function useSuppliersPage(q: ListQuery) { const { adapter, ready } = useErp(); return useQuery({ queryKey: qk.suppliers.list(q), queryFn: () => adapter.suppliers.list(q), placeholderData: keepPreviousData, enabled: ready }) }
export function useBranches() { const { adapter, ready } = useErp(); return useQuery({ queryKey: qk.branches, queryFn: () => adapter.branches.list(), enabled: ready, staleTime: Infinity }) }

export function useUpsertProduct() { const { adapter } = useErp(); const qc = useQueryClient(); return useMutation({ mutationFn: adapter.products.upsert, onSuccess: (p) => { qc.setQueryData(qk.products.detail(p.sku), p); qc.invalidateQueries({ queryKey: qk.products.all }) } }) }
export function useBulkPatchProducts() { const { adapter } = useErp(); const qc = useQueryClient(); return useMutation({ mutationFn: ({ skus, patch }: { skus: string[]; patch: Parameters<ErpAdapter['products']['bulkPatch']>[1] }) => adapter.products.bulkPatch(skus, patch), onSuccess: () => qc.invalidateQueries({ queryKey: qk.products.all }) }) }

/** Device preference with optimistic update (column visibility, density, scanner visibility, collapse state, layout…). */
export function usePref<T>(key: string, fallback: T): [T, (v: T | ((prev: T) => T)) => void, boolean] {
  const { adapter } = useErp(); const qc = useQueryClient()
  const q = useQuery({ queryKey: qk.pref(key), queryFn: () => adapter.prefs.get<T>(key, fallback), staleTime: Infinity })
  const m = useMutation({ mutationFn: (v: T) => adapter.prefs.set(key, v) })
  // Functional updates must see each other synchronously (several layout patches can land in one tick), so the cache is written before the mutation is queued.
  const set = useCallback((v: T | ((prev: T) => T)) => { const prev = (qc.getQueryData(qk.pref(key)) as T | undefined) ?? fallback; const next = typeof v === 'function' ? (v as (p: T) => T)(prev) : v; qc.setQueryData(qk.pref(key), next); m.mutate(next) }, [qc, key, fallback, m])
  return [q.data ?? fallback, set, q.isSuccess]
}
export function useSavedViews(tableId: string) {
  const { adapter, ready } = useErp(); const qc = useQueryClient()
  const list = useQuery({ queryKey: qk.savedViews(tableId), queryFn: () => adapter.savedViews.list(tableId), enabled: ready })
  const save = useMutation({ mutationFn: (v: SavedView) => adapter.savedViews.save(v), onSuccess: () => qc.invalidateQueries({ queryKey: qk.savedViews(tableId) }) })
  const remove = useMutation({ mutationFn: (id: string) => adapter.savedViews.remove(id), onSuccess: () => qc.invalidateQueries({ queryKey: qk.savedViews(tableId) }) })
  return { views: list.data ?? [], save, remove, isLoading: list.isLoading }
}
export function useAudit() { const { adapter, session } = useErp(); return useCallback((action: string, entity: string, entityId?: string, detail?: string) => adapter.audit({ action, entity, entityId, detail, user: session.userName, role: session.role, branchId: session.branchId, deviceId: session.deviceId }).catch(() => undefined), [adapter, session]) }
export function useRecentAudit(limit = 50) { return useLiveQuery(() => db.audit.orderBy('ts').reverse().limit(limit).toArray(), [limit], []) }
export function useOutboxCount() { return useLiveQuery(() => db.outbox.where('status').equals('queued').count(), [], 0) }
