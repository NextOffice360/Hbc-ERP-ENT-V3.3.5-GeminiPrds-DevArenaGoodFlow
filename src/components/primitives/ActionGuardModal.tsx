import { isFloatingTarget, registerDismiss } from '@/lib/dismiss'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, m } from 'motion/react'
import { cx } from '@/lib/format'
import { useIsMobile } from '@/lib/hooks'
import { presets, useMotionPolicy } from '@/theme/motion'
import { GuardBar, useOverlayFocus, useOverlayGuard } from './overlayGuard'
import { useEscape, useOverlayStack } from './Popover'
import { WindowControls, useWindowChrome } from './WindowChrome'

export interface ActionGuardModalProps {
  open: boolean; title: ReactNode; subtitle?: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode
  /** Width preset; `auto` sizes to the content (tables, wide grids) between 640 px and the viewport. Every preset is capped at 96 vw. */
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'auto'; dirty?: boolean; dirtyMessage?: string; className?: string; noPad?: boolean; closeOnOutside?: boolean; headerActions?: ReactNode
  /** Windowed mode: draggable title, resizable edges, maximize / fullscreen / minimize; geometry persists under `id`. Height follows the content until the user resizes. */
  windowed?: boolean; id?: string; icon?: ReactNode; onOpenAsTab?: () => void; testId?: string
}
const WIDTH = { sm: 460, md: 640, lg: 880, xl: 1200, auto: 640 }

/** Modal with Esc + click-outside close, unsaved-data guard, focus restore, bottom-sheet on phones, optional window chrome on desktop. */
export function ActionGuardModal({ open, title, subtitle, onClose, children, footer, size = 'md', dirty, dirtyMessage, className, noPad, closeOnOutside = true, headerActions, windowed, id: winId, icon, onOpenAsTab, testId }: ActionGuardModalProps) {
  const id = useId()
  const mobile = useIsMobile()
  const panelRef = useRef<HTMLDivElement>(null)
  const { durations } = useMotionPolicy()
  const { guardOpen, attemptClose, confirmDiscard, cancelDiscard } = useOverlayGuard(dirty, onClose)
  const isTop = useOverlayStack(id, open)
  const win = useWindowChrome({ id: winId ?? `modal-${typeof title === 'string' ? title.toLowerCase().replace(/\W+/g, '-') : id}`, enabled: !!windowed && !mobile, open, defaultWidth: WIDTH[size], title, onClose, panelRef })
  useEscape(attemptClose, open && !win.hidden, isTop)
  const rootRef = useRef<HTMLDivElement>(null)
  useEffect(() => { if (!open || win.hidden || !closeOnOutside) return; return registerDismiss({ label: 'modal', inside: (t) => !isTop() || !!panelRef.current?.contains(t) || isFloatingTarget(t, rootRef.current), close: attemptClose, holds: () => !!dirty, transient: false }) }, [open, win.hidden, closeOnOutside, isTop, attemptClose, dirty])
  useOverlayFocus(open && !win.hidden, panelRef)
  const windowedOn = !!windowed && !mobile
  const [vvh, setVvh] = useState<number | null>(null)
  useEffect(() => { if (!mobile || !open) return; const vv = window.visualViewport; if (!vv) return; const fn = () => setVvh(Math.round(vv.height)); fn(); vv.addEventListener('resize', fn); return () => vv.removeEventListener('resize', fn) }, [mobile, open])
  return createPortal(
    <AnimatePresence>
      {open && (
        <m.div ref={rootRef} key={id} {...presets.fade} exit={{ opacity: 0, transition: { duration: durations.exit.scale } }} transition={{ duration: durations.scale }} className={cx('fixed inset-x-0 top-0 h-dvh z-[70] flex items-end sm:items-center justify-center', win.hidden && 'pointer-events-none opacity-0')} role="dialog" aria-modal="true" aria-labelledby={`${id}-title`} aria-hidden={win.hidden || undefined} data-testid={testId}>
          <div className="absolute inset-0 bg-black/45 backdrop-blur-[1px]" data-testid="modal-backdrop" onMouseDown={() => closeOnOutside && attemptClose()} />
          <m.div ref={panelRef} {...presets.sheet} exit={{ ...presets.sheet.exit, transition: { duration: durations.exit.modal } }} transition={win.dragging ? { duration: 0 } : { duration: durations.modal }} data-mode={win.mode} className={cx('relative bg-surface border border-line shadow-hbc-lg flex flex-col max-h-[92vh] w-full overflow-hidden', mobile ? 'rounded-t-hbc-lg' : win.mode === 'fullscreen' ? 'rounded-none' : 'rounded-hbc-lg', win.dragging && 'select-none dragging-smooth', className)} style={win.dragging ? { ...(win.style ?? {}), transition: 'none !important', willChange: 'left, top, width, height', userSelect: 'none' } : (win.style ?? (mobile ? { maxWidth: '100vw', maxHeight: vvh ? vvh - 8 : undefined } : size === 'auto' ? { width: 'fit-content', minWidth: `min(${WIDTH.auto}px, 96vw)`, maxWidth: '96vw' } : { maxWidth: `min(${WIDTH[size]}px, 96vw)` }))}>
            {win.edges}
            <div className={cx('flex items-start gap-2 px-4 py-3 border-b border-line', windowedOn && win.mode === 'normal' && 'cursor-move')} {...win.titleHandlers}>
              {icon && <span className="mt-0.5 text-muted shrink-0">{icon}</span>}
              <div className="flex-1 min-w-0"><div id={`${id}-title`} className="font-semibold text-base leading-snug break-words line-clamp-2">{title}</div>{subtitle && <div className="text-xs text-muted mt-0.5 line-clamp-2">{subtitle}</div>}</div>
              {headerActions}
              {windowedOn ? <WindowControls mode={win.mode} onMinimize={win.minimize} onToggleMax={win.toggleMax} onToggleFullscreen={win.toggleFullscreen} onOpenAsTab={onOpenAsTab} onClose={attemptClose} /> : <WindowControls onOpenAsTab={onOpenAsTab} onClose={attemptClose} />}
            </div>
            <GuardBar open={guardOpen} message={dirtyMessage} onDiscard={confirmDiscard} onKeep={cancelDiscard} />
            <div className={cx('flex-1 overflow-y-auto overflow-x-auto overscroll-contain min-h-0', !noPad && 'p-4')}>{children}</div>
            {footer && <div className={cx('border-t border-line px-4 py-3 flex items-center justify-end gap-2 flex-wrap bg-surface-2/60', mobile && 'pb-[max(0.75rem,env(safe-area-inset-bottom))]')}>{footer}</div>}
          </m.div>
        </m.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
