import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, m } from 'motion/react'
import { AlertTriangle } from 'lucide-react'
import { useT } from '@/i18n'

/** Shared unsaved-changes guard for drawers and modals: Esc / outside click → inline Discard | Keep editing bar (no window.confirm). */
export function useOverlayGuard(dirty: boolean | undefined, onClose: () => void) {
  const [guardOpen, setGuardOpen] = useState(false)
  const attemptClose = useCallback(() => { if (dirty) setGuardOpen(true); else onClose() }, [dirty, onClose])
  const confirmDiscard = useCallback(() => { setGuardOpen(false); onClose() }, [onClose])
  const cancelDiscard = useCallback(() => setGuardOpen(false), [])
  useEffect(() => { if (!dirty) setGuardOpen(false) }, [dirty])
  return { guardOpen, attemptClose, confirmDiscard, cancelDiscard }
}

export function GuardBar({ open, message, onDiscard, onKeep }: { open: boolean; message?: string; onDiscard: () => void; onKeep: () => void }) {
  const t = useT()
  return (
    <AnimatePresence>
      {open && (
        <m.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
          <div className="flex items-center gap-2 px-4 py-2 bg-warning/10 border-b border-warning/30 text-sm">
            <AlertTriangle size={15} className="text-warning shrink-0" /><span className="flex-1">{message ?? t('m.unsavedPrompt')}</span>
            <button type="button" onClick={onKeep} className="btn btn-outline btn-sm" autoFocus>{t('a.keepEditing')}</button>
            <button type="button" onClick={onDiscard} className="btn btn-danger btn-sm">{t('a.discard')}</button>
          </div>
        </m.div>
      )}
    </AnimatePresence>
  )
}

/** Body scroll lock + focus restore while an overlay is open. */
export function useOverlayFocus(open: boolean, panelRef: React.RefObject<HTMLElement | null>) {
  const prev = useRef<HTMLElement | null>(null)
  useEffect(() => {
    if (!open) return
    prev.current = document.activeElement as HTMLElement | null
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const id = window.setTimeout(() => { const first = panelRef.current?.querySelector<HTMLElement>('[data-autofocus], input:not([type=hidden]), select, textarea, button:not([aria-label="Close (Esc)"])'); first?.focus() }, 30)
    return () => { window.clearTimeout(id); document.body.style.overflow = prevOverflow; prev.current?.focus?.() }
  }, [open, panelRef])
}
