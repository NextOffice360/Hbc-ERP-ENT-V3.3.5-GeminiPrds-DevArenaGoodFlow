import { db } from './db'
import { emit, on } from './events'
import { finalNo } from './core/ops'
import type { OutboxItem } from './schemas'

export interface SyncStatus { state: 'idle' | 'flushing' | 'error' | 'offline'; pending: number; failed: number; lastSyncAt?: number; lastError?: string }
export interface SyncEngine { flush(): Promise<number>; status(): SyncStatus; start(isOnline: () => boolean): void; stop(): void; retryFailed(): Promise<void> }

/**
 * Outbox sync engine. `push` sends one item to the server (http adapter) or simulates it (preview adapter).
 * Offline TMP document numbers are replaced by final numbers once the server (or the local sequence) assigns them.
 */
export function createSyncEngine(opts: { push: (item: OutboxItem) => Promise<{ no?: string } | void>; intervalMs?: number; simulateLatencyMs?: number; isOnline?: () => boolean }): SyncEngine {
  let status: SyncStatus = { state: 'idle', pending: 0, failed: 0 }
  let timer: number | null = null
  let online: () => boolean = opts.isOnline ?? (() => (typeof navigator !== 'undefined' ? navigator.onLine !== false : true))
  let running = false
  const set = (p: Partial<SyncStatus>) => { status = { ...status, ...p }; emit({ type: 'sync', state: status.state === 'offline' ? 'idle' : status.state, pending: status.pending }, false) }
  const refreshCounts = async () => { status.pending = await db.outbox.where('status').equals('queued').count(); status.failed = await db.outbox.where('status').equals('failed').count() }

  async function finalizeNumbers(item: OutboxItem, serverNo?: string) {
    if (item.kind === 'sale.create' || item.kind === 'quotation.create') {
      const s = await db.sales.get(item.recordId ?? '')
      if (s && s.tmpNo && s.no.startsWith('TMP-')) { const no = serverNo ?? (await finalNo(item.kind === 'quotation.create' ? 'QT' : (s.no.split('-')[1] ?? 'INV'))); await db.sales.update(s.id, { no, syncState: 'synced' }); await db.movements.where('ref').equals(s.tmpNo).modify({ ref: no }); await db.khata.filter((k) => k.ref === s.tmpNo).modify({ ref: no }); await db.fiscalQueue.where('saleId').equals(s.id).modify({ saleNo: no, status: 'queued' }) }
      else if (s) await db.sales.update(s.id, { syncState: 'synced' })
    }
  }

  async function flush(): Promise<number> {
    if (running) return 0
    if (!online()) { await refreshCounts(); set({ state: 'offline' }); return 0 }
    running = true
    let done = 0
    try {
      const items = await db.outbox.where('status').equals('queued').sortBy('createdAt')
      if (items.length) set({ state: 'flushing', pending: items.length })
      for (const it of items) {
        if (!online()) break
        await db.outbox.update(it.id!, { status: 'syncing' })
        try {
          if (opts.simulateLatencyMs) await new Promise((r) => setTimeout(r, opts.simulateLatencyMs))
          const res = await opts.push(it)
          await finalizeNumbers(it, res?.no)
          await db.outbox.update(it.id!, { status: 'synced' }); done++
        } catch (e) {
          const attempts = it.attempts + 1
          await db.outbox.update(it.id!, { status: attempts >= 5 ? 'failed' : 'queued', attempts, lastError: e instanceof Error ? e.message : String(e) })
          if (attempts >= 5) set({ lastError: e instanceof Error ? e.message : String(e) })
          break
        }
      }
      await refreshCounts()
      set({ state: status.failed ? 'error' : 'idle', lastSyncAt: done ? Date.now() : status.lastSyncAt })
      if (done) { emit({ type: 'changed', entity: 'sales' }); emit({ type: 'changed', entity: 'outbox' }) }
    } finally { running = false }
    return done
  }
  return {
    flush, status: () => status,
    start(isOnline) { online = isOnline; refreshCounts().then(() => set({})); timer = window.setInterval(() => { void flush() }, opts.intervalMs ?? 15000); window.addEventListener('online', () => { void flush() }); on('sync', (e) => { if (e.type === 'sync' && e.state === 'queued') window.setTimeout(() => { void flush() }, 400) }); void flush() },
    stop() { if (timer) window.clearInterval(timer); timer = null },
    async retryFailed() { await db.outbox.where('status').equals('failed').modify({ status: 'queued', attempts: 0 }); await flush() },
  }
}
