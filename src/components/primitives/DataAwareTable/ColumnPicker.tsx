import { useMemo } from 'react'
import type { Table } from '@tanstack/react-table'
import { Columns3, Pin, PinOff, RotateCcw } from 'lucide-react'
import { useT } from '@/i18n'
import { Popover } from '../Popover'
import { Toggle } from '../atoms'
import { columnLabel } from './exportCsv'
import { isSystemCol } from './types'

/** Show / Hide Columns (grouped) + pin to start, persisted per table. */
export function ColumnPicker<T>({ table, onReset, onPin }: { table: Table<T>; onReset: () => void; onPin: (id: string, pinned: boolean) => void }) {
  const t = useT()
  const groups = useMemo(() => {
    const g = new Map<string, ReturnType<Table<T>['getAllLeafColumns']>>()
    for (const c of table.getAllLeafColumns()) { if ((isSystemCol(c.id) && c.id !== '__actions') || c.columnDef.enableHiding === false) continue; const key = c.id === '__actions' ? 'Layout' : (c.columnDef.meta?.group ?? 'Columns'); g.set(key, [...(g.get(key) ?? []), c]) }
    return [...g.entries()]
  }, [table])
  const hidden = table.getAllLeafColumns().filter((c) => !isSystemCol(c.id) && !c.getIsVisible()).length
  return (
    <Popover align="end" width={300} closeOnClick={false} trigger={({ toggle }) => <button type="button" onClick={toggle} className="btn btn-outline btn-sm" title={t('a.columns')}><Columns3 size={14} /><span className="hidden sm:inline">{t('a.columns')}</span>{hidden > 0 && <span className="chip bg-surface-2 text-muted num">{hidden} hidden</span>}</button>}>
      <div className="p-2 text-sm max-h-[60vh] overflow-auto">
        {groups.map(([g, cs]) => (
          <div key={g} className="mb-2">
            <div className="label px-1 py-1 flex items-center justify-between"><span>{g}</span><span className="text-2xs normal-case tracking-normal"><button type="button" onClick={() => cs.forEach((c) => c.toggleVisibility(true))} className="hover:text-ink">all</button> · <button type="button" onClick={() => cs.forEach((c) => c.toggleVisibility(false))} className="hover:text-ink">none</button></span></div>
            {cs.map((c) => { const pinned = c.getIsPinned() === 'left'; return (
              <div key={c.id} className="flex items-center gap-1 px-1 py-1 hover:bg-surface-2 rounded hr-parent">
                <span className="flex-1 truncate text-xs">{columnLabel(c)}{c.columnDef.meta?.sensitive && <span className="chip bg-warning/10 text-warning ms-1">sensitive</span>}</span>
                <button type="button" onClick={() => onPin(c.id, !pinned)} className={pinned ? 'text-primary' : 'text-muted hr'} title={pinned ? 'Unpin' : 'Pin to start'}>{pinned ? <Pin size={12} /> : <PinOff size={12} />}</button>
                <Toggle size="sm" checked={c.getIsVisible()} onChange={(v) => c.toggleVisibility(v)} ariaLabel={columnLabel(c)} />
              </div>) })}
          </div>
        ))}
        <button type="button" onClick={onReset} className="btn btn-ghost btn-sm w-full justify-start text-muted"><RotateCcw size={12} /> Reset to default view</button>
      </div>
    </Popover>
  )
}
