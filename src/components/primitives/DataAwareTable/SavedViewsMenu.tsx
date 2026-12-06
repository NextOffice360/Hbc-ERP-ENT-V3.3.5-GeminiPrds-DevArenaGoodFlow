import { useState } from 'react'
import { Bookmark, Check, Star, Trash2 } from 'lucide-react'
import { cx } from '@/lib/format'
import { useT } from '@/i18n'
import type { SavedView } from '@/services/schemas'
import { Popover } from '../Popover'
import { ActionButton } from '../ActionButton'

export function SavedViewsMenu({ views, onApply, onSave, onSetDefault, onRemove, activeName }: { views: SavedView[]; onApply: (v: SavedView) => void; onSave: (name: string, isDefault: boolean) => Promise<unknown>; onSetDefault: (v: SavedView, d: boolean) => Promise<unknown>; onRemove: (id: string) => Promise<unknown>; activeName?: string }) {
  const t = useT()
  const [name, setName] = useState('')
  return (
    <Popover align="end" width={300} closeOnClick={false} trigger={({ toggle }) => <button type="button" onClick={toggle} className="btn btn-outline btn-sm" title={t('a.savedViews')}><Bookmark size={14} /><span className="hidden sm:inline">{activeName ?? t('a.savedViews')}</span>{views.length > 0 && <span className="chip bg-surface-2 text-muted num">{views.length}</span>}</button>}>
      {(close) => (
        <div className="p-2 text-sm flex flex-col gap-1">
          {views.length === 0 && <div className="text-xs text-muted px-1 py-2">No saved views yet — arrange columns, sort and density, then save.</div>}
          {views.map((v) => (
            <div key={v.id} className={cx('flex items-center gap-1 px-1 py-1 rounded hover:bg-surface-2 hr-parent', activeName === v.name && 'bg-primary/5')}>
              <button type="button" onClick={() => { onApply(v); close() }} className="flex-1 text-start text-xs truncate inline-flex items-center gap-1">{activeName === v.name && <Check size={11} className="text-primary" />}{v.name}</button>
              <button type="button" onClick={() => onSetDefault(v, !v.isDefault)} className={v.isDefault ? 'text-warning' : 'text-muted hr'} title={v.isDefault ? 'Default view' : 'Make default'}><Star size={12} fill={v.isDefault ? 'currentColor' : 'none'} /></button>
              <button type="button" onClick={() => onRemove(v.id)} className="text-muted hover:text-danger hr" title="Delete view"><Trash2 size={12} /></button>
            </div>
          ))}
          <div className="border-t border-line mt-1 pt-2 flex gap-1">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Save current as…" className="input !min-h-[30px] text-xs" onKeyDown={(e) => { if (e.key === 'Enter' && name.trim()) { void onSave(name.trim(), false).then(() => setName('')) } }} />
            <ActionButton size="sm" disabled={!name.trim()} disabledReason="Give the view a name" onClick={async () => { await onSave(name.trim(), false); setName('') }}>{t('a.save')}</ActionButton>
          </div>
        </div>
      )}
    </Popover>
  )
}
