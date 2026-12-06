import { AnimatePresence, m } from 'motion/react'
import { Check, CloudOff, Save, Trash2 } from 'lucide-react'
import { cx, fmtRelative } from '@/lib/format'
import { useNow } from '@/lib/hooks'
import { useT } from '@/i18n'
import { useErpOptional, useOutboxCount } from '@/services/ErpContext'
import { useDraftStatuses, useUnloadGuard } from '@/services/drafts'
import { db } from '@/services/db'
import { presets, useMotionPolicy } from '@/theme/motion'
import { Popover } from './Popover'
import { Spinner } from './atoms'

/**
 * Bottom status bar fed by the auto-draft registry (Dexie): Unsaved → Saving… → Draft saved · n s ago,
 * plus offline / outbox state. Renders nothing when there is nothing to say.
 */
export function DirtyStatusBar({ inline, className, onDiscard }: { inline?: boolean; className?: string; onDiscard?: (formId: string) => void }) {
  const t = useT()
  const statuses = useDraftStatuses()
  const outbox = useOutboxCount()
  const erp = useErpOptional()
  const { edge } = useMotionPolicy()
  useNow(5000)
  useUnloadGuard()
  const online = erp?.online ?? true
  const dirty = statuses.filter((s) => s.dirty || s.saving)
  const saving = statuses.some((s) => s.saving)
  const latestSaved = statuses.filter((s) => s.savedAt).sort((a, b) => (b.savedAt ?? 0) - (a.savedAt ?? 0))[0]
  const show = dirty.length > 0 || !!latestSaved || !online || outbox > 0
  const discard = async (formId: string) => { await db.drafts.delete(formId); onDiscard?.(formId) }
  const tone = !online ? 'warning' : dirty.length ? 'warning' : 'success'
  return (
    <AnimatePresence>
      {show && (
        <m.div key="dsb" {...presets.bar} className={cx(inline ? 'relative' : 'fixed bottom-0 inset-x-0 z-40 px-3 pb-2 pointer-events-none', className)}>
          <div className={cx('mx-auto max-w-3xl card shadow-hbc-lg px-3 py-1.5 flex items-center gap-3 text-xs pointer-events-auto', (!online || outbox > 0) && edge('syncing', true, 'warn'))}>
            <span className={cx('inline-flex items-center gap-1.5 font-medium', tone === 'warning' ? 'text-warning' : 'text-success')}>
              {saving ? <Spinner size={12} /> : dirty.length ? <span className="w-2 h-2 rounded-full bg-warning pulse" /> : <Check size={13} />}
              {saving ? t('s.saving') : dirty.length ? `${t('s.unsaved')} · ${dirty.length}` : latestSaved ? `${t('s.draftSaved')} · ${fmtRelative(latestSaved.savedAt!)}` : ''}
            </span>
            {statuses.length > 0 && (
              <Popover width={300} closeOnClick={false} trigger={({ toggle }) => <button type="button" onClick={toggle} className="text-muted hover:text-ink inline-flex items-center gap-1"><Save size={12} /> {statuses.length} form{statuses.length > 1 ? 's' : ''}</button>}>
                <div className="p-2 text-xs flex flex-col gap-1">
                  {statuses.map((s) => <div key={s.formId} className="flex items-center gap-2 px-1 py-1 rounded hover:bg-surface-2"><span className={cx('w-2 h-2 rounded-full shrink-0', s.saving ? 'bg-info pulse' : s.dirty ? 'bg-warning' : 'bg-success')} /><span className="flex-1 min-w-0"><span className="block truncate font-medium">{s.title}</span><span className="block text-muted">{s.error ? s.error : s.saving ? t('s.saving') : s.dirty ? t('s.unsaved') : s.savedAt ? `${t('s.draftSaved')} ${fmtRelative(s.savedAt)}` : 'Clean'}</span></span><button type="button" onClick={() => discard(s.formId)} className="btn btn-ghost btn-icon-sm text-muted hover:text-danger" title="Discard draft"><Trash2 size={12} /></button></div>)}
                  <div className="text-2xs text-muted px-1 pt-1">Drafts live in IndexedDB — power loss, tab switch or reload resumes exactly here.</div>
                </div>
              </Popover>
            )}
            <span className="flex-1" />
            {!online && <span className="inline-flex items-center gap-1 text-warning"><CloudOff size={12} /> {t('s.offline')}</span>}
            {outbox > 0 && <span className="num text-warning">{outbox} {t('s.queued').toLowerCase()}</span>}
            {erp && <span className="text-muted">{erp.adapter.kind === 'preview' ? 'Preview adapter' : 'Live API'}</span>}
          </div>
        </m.div>
      )}
    </AnimatePresence>
  )
}
