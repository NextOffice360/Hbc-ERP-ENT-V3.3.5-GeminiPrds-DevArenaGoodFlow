import { useCallback, useMemo } from 'react'
import { usePref, useSavedViews } from '@/services/ErpContext'
import type { Density, SavedView, TableViewState } from '@/services/schemas'
import { uid } from '@/lib/format'

export const DEFAULT_VIEW: TableViewState = { columnVisibility: {}, columnOrder: [], sorting: [], density: 'standard', globalFilter: '', pinnedLeft: [], columnSizing: {}, grouping: [], columnFilters: [], wrap: false, gridStyle: 'inherit', cardMode: 'auto', showFooter: true, expandedColumns: undefined, stickyHeader: true, stickyFooter: true, stickyColumnsCount: undefined }

/** Per-table persisted view state (device pref) + named saved views (Dexie / API). */
export function useTableViewState(tableId: string, defaults: Partial<TableViewState> = {}) {
  const base = useMemo(() => ({ ...DEFAULT_VIEW, ...defaults }), [defaults])
  const [stored, setStored, loaded] = usePref<Partial<TableViewState>>(`table:${tableId}`, {})
  const state: TableViewState = useMemo(() => ({ ...base, ...stored }), [base, stored])
  const patch = useCallback((p: Partial<TableViewState> | ((s: TableViewState) => Partial<TableViewState>)) => setStored((prev) => { const cur = { ...base, ...prev }; const next = typeof p === 'function' ? p(cur) : p; return { ...prev, ...next } }), [setStored, base])
  const { views, save, remove } = useSavedViews(tableId)
  const applyView = useCallback((v: SavedView) => patch({ ...v.state }), [patch])
  const saveCurrentAs = useCallback((name: string, isDefault = false) => save.mutateAsync({ id: uid('view'), tableId, name, state, isDefault, updatedAt: Date.now() }), [save, tableId, state])
  const setDefault = useCallback((v: SavedView, isDefault: boolean) => save.mutateAsync({ ...v, isDefault, updatedAt: Date.now() }), [save])
  const reset = useCallback(() => setStored({}), [setStored])
  const setDensity = useCallback((density: Density) => patch({ density }), [patch])
  return { state, patch, loaded, views, applyView, saveCurrentAs, setDefault, removeView: (id: string) => remove.mutateAsync(id), reset, setDensity }
}
