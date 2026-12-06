import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { db } from './db'
import type { Draft } from './schemas'

/**
 * Auto-draft registry · every form that calls useAutoDraft() reports dirty/saving/saved here,
 * DirtyStatusBar renders the aggregate, and Dexie keeps the draft so power loss / tab switch never loses work.
 */
export interface DraftStatus { formId: string; title: string; dirty: boolean; saving: boolean; savedAt?: number; error?: string }
const states = new Map<string, DraftStatus>()
const listeners = new Set<() => void>()
let snapshot: DraftStatus[] = []
function emit() { snapshot = [...states.values()]; listeners.forEach((l) => l()) }
function update(formId: string, patch: Partial<DraftStatus>) { const cur = states.get(formId) ?? { formId, title: formId, dirty: false, saving: false }; states.set(formId, { ...cur, ...patch }); emit() }
function unregister(formId: string) { states.delete(formId); emit() }
export const draftRegistry = {
  subscribe: (l: () => void) => { listeners.add(l); return () => listeners.delete(l) },
  getSnapshot: () => snapshot,
  anyDirty: () => snapshot.some((s) => s.dirty || s.saving),
}
export function useDraftStatuses(): DraftStatus[] { return useSyncExternalStore(draftRegistry.subscribe, draftRegistry.getSnapshot, draftRegistry.getSnapshot) }

export interface AutoDraftOptions<T> { title?: string; enabled?: boolean; debounceMs?: number; isDirty?: (value: T) => boolean; route?: string }

/**
 * Persist `value` to Dexie `drafts` (debounced) whenever it changes while dirty.
 * Returns the previously saved draft (for a "Restore?" prompt), plus discard / markClean helpers.
 */
export function useAutoDraft<T>(formId: string, value: T, opts: AutoDraftOptions<T> = {}) {
  const { title = formId, enabled = true, debounceMs = 600 } = opts
  const [savedDraft, setSavedDraft] = useState<Draft | null>(null)
  const [restoreChecked, setRestoreChecked] = useState(false)
  const first = useRef(true)
  const timer = useRef<number | null>(null)
  const latest = useRef(value); latest.current = value
  const dirtyFn = useRef(opts.isDirty); dirtyFn.current = opts.isDirty

  useEffect(() => {
    let alive = true
    db.drafts.get(formId).then((d) => { if (alive) { setSavedDraft(d ?? null); setRestoreChecked(true) } }).catch(() => alive && setRestoreChecked(true))
    update(formId, { title })
    return () => { alive = false; if (timer.current) window.clearTimeout(timer.current); unregister(formId) }
  }, [formId, title])

  useEffect(() => {
    if (!enabled) return
    if (first.current) { first.current = false; return }
    const dirty = dirtyFn.current ? dirtyFn.current(value) : true
    if (!dirty) { update(formId, { dirty: false, saving: false }); return }
    update(formId, { dirty: true })
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(async () => {
      update(formId, { saving: true })
      try { await db.drafts.put({ formId, title, data: latest.current, updatedAt: Date.now(), route: opts.route }); update(formId, { saving: false, savedAt: Date.now(), error: undefined }) }
      catch (e) { update(formId, { saving: false, error: e instanceof Error ? e.message : 'Draft save failed' }) }
    }, debounceMs)
  }, [value, enabled, formId, title, debounceMs, opts.route])

  const discard = useCallback(async () => { if (timer.current) window.clearTimeout(timer.current); await db.drafts.delete(formId); setSavedDraft(null); update(formId, { dirty: false, saving: false, savedAt: undefined }) }, [formId])
  const markClean = useCallback(async () => { if (timer.current) window.clearTimeout(timer.current); await db.drafts.delete(formId); update(formId, { dirty: false, saving: false, savedAt: Date.now() }) }, [formId])
  const dismissRestore = useCallback(() => setSavedDraft(null), [])
  return { savedDraft, restoreChecked, discard, markClean, dismissRestore }
}

/** Warn on window close only when something is still unsaved (drafts are already on disk). */
export function useUnloadGuard() {
  useEffect(() => { const fn = (e: BeforeUnloadEvent) => { if (draftRegistry.anyDirty()) { e.preventDefault(); e.returnValue = '' } }; window.addEventListener('beforeunload', fn); return () => window.removeEventListener('beforeunload', fn) }, [])
}

export async function enqueueOutbox(kind: string, payload: unknown, recordId = String(Date.now())) { await db.outbox.add({ kind, payload, idempotencyKey: `${kind}:${recordId}`, status: 'queued', createdAt: Date.now(), attempts: 0, recordId }) }
export async function flushOutbox(send: (kind: string, payload: unknown) => Promise<void>) {
  const items = await db.outbox.where('status').equals('queued').toArray()
  for (const it of items) { try { await send(it.kind, it.payload); await db.outbox.update(it.id!, { status: 'synced' }) } catch (e) { await db.outbox.update(it.id!, { attempts: it.attempts + 1, lastError: e instanceof Error ? e.message : String(e) }) } }
  return items.length
}
