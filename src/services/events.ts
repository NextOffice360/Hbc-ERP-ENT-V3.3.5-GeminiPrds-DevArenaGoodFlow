/**
 * In-app event bus with cross-window fan-out (BroadcastChannel). Used for: query invalidation after writes,
 * policy changes, layout sync to pop-outs, notifications and agent alerts. Pure browser APIs, no dependency.
 */
export type ErpEvent =
  | { type: 'changed'; entity: string; ids?: string[] }
  | { type: 'policies.changed' }
  | { type: 'notification'; id: string; title: string; severity: 'info' | 'success' | 'warning' | 'danger' }
  | { type: 'layout'; key: string; value: unknown }
  | { type: 'gate'; branchId: string; open: boolean }
  | { type: 'agent.alert'; agentId: string; count: number }
  | { type: 'sync'; state: 'queued' | 'flushing' | 'idle' | 'error'; pending: number }
  | { type: 'navigate'; route: string; params?: Record<string, string> }

type Handler = (e: ErpEvent) => void
const handlers = new Map<string, Set<Handler>>()
let channel: BroadcastChannel | null = null
try { channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('hbc-erp') : null } catch { channel = null }
const windowId = Math.random().toString(36).slice(2, 10)

function dispatch(e: ErpEvent) {
  handlers.get(e.type)?.forEach((h) => { try { h(e) } catch (err) { console.error('event handler', err) } })
  handlers.get('*')?.forEach((h) => { try { h(e) } catch (err) { console.error('event handler', err) } })
}
channel?.addEventListener('message', (m: MessageEvent<{ from: string; event: ErpEvent }>) => { if (m.data?.from !== windowId && m.data?.event) dispatch(m.data.event) })

export function emit(e: ErpEvent, broadcast = true) { dispatch(e); if (broadcast) channel?.postMessage({ from: windowId, event: e }) }
export function on(type: ErpEvent['type'] | '*', handler: Handler): () => void {
  if (!handlers.has(type)) handlers.set(type, new Set())
  handlers.get(type)!.add(handler)
  return () => { handlers.get(type)?.delete(handler) }
}
export const changed = (entity: string, ids?: string[]) => emit({ type: 'changed', entity, ids })
export const WINDOW_ID = windowId
