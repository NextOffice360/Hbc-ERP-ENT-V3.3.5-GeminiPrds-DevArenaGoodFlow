import { useEffect, useRef, useState } from 'react'
import { Lock, LogOut } from 'lucide-react'
import { cx } from '@/lib/format'
import { Num } from '@/i18n'
import { useErp } from '@/services/ErpContext'
import { usePolicies } from '@/services/policiesContext'
import { useUsers } from '@/services/live'
import { bumpSessionLocks, touchSession, verifyUnlock } from '@/services/core/security'

/**
 * Idle lock (RAW-16 §12) · after `security.sessionIdleLockMinutes` without pointer / key / touch input the screen locks.
 * Unlock with the user's own PIN (Manager PIN when the user has none); attempts share the PIN lockout budget.
 * `window.dispatchEvent(new Event('hbc:lock'))` locks immediately (Power Panel → Security → "Lock now").
 */
export function IdleLock() {
  const erp = useErp(); const { policies } = usePolicies(); const users = useUsers()
  const mins = policies.security.sessionIdleLockMinutes
  const [locked, setLocked] = useState(false)
  const [pin, setPin] = useState(''); const [err, setErr] = useState('')
  const last = useRef(Date.now()); const lockedRef = useRef(false)
  const me = users.find((u) => u.id === erp.session.userId)
  useEffect(() => { lockedRef.current = locked }, [locked])
  useEffect(() => {
    if (!erp.session.loggedIn) return
    const s = erp.session
    const lock = (why: string) => { if (lockedRef.current) return; lockedRef.current = true; setLocked(true); setPin(''); setErr(''); void bumpSessionLocks(); void erp.adapter.audit({ action: 'Screen locked', entity: 'security', detail: why, user: s.userName, role: s.role, branchId: s.branchId, deviceId: s.deviceId }).catch(() => undefined) }
    const bump = () => { last.current = Date.now(); void touchSession() }
    const evs: (keyof WindowEventMap)[] = ['pointerdown', 'keydown', 'touchstart', 'wheel']
    evs.forEach((e) => window.addEventListener(e, bump, { passive: true }))
    const manual = () => lock('manual')
    window.addEventListener('hbc:lock', manual)
    const id = window.setInterval(() => { if (mins > 0 && Date.now() - last.current >= mins * 60000) lock(`idle ${mins} min`) }, 1000)
    return () => { evs.forEach((e) => window.removeEventListener(e, bump)); window.removeEventListener('hbc:lock', manual); window.clearInterval(id) }
  }, [mins, erp.session, erp.adapter])
  if (!locked || !erp.session.loggedIn) return null
  const tryUnlock = async (candidate: string) => {
    const v = await verifyUnlock(erp.ctx(), candidate, me?.pin || undefined)
    if (v.ok) { setLocked(false); setPin(''); setErr(''); last.current = Date.now(); return }
    setPin('')
    setErr(v.reason === 'locked' ? `Too many attempts — locked until ${new Date(v.lockedUntil ?? Date.now()).toLocaleTimeString()}` : v.reason === 'unset' ? 'No PIN is set — sign out and in again' : `Wrong PIN · ${v.remaining} attempt${v.remaining === 1 ? '' : 's'} left`)
  }
  const key = (k: string) => { setErr(''); if (k === '⌫') { setPin((p) => p.slice(0, -1)); return } if (pin.length >= 8) return; const next = pin + k; setPin(next); if (me?.pin && next.length === me.pin.length && next.length >= 4) void tryUnlock(next) }
  return <div className="fixed inset-0 z-[95] bg-bg/95 backdrop-blur grid place-items-center p-4" data-testid="idle-lock" role="dialog" aria-modal="true" aria-label="Screen locked">
    <div className="card p-5 w-full max-w-xs flex flex-col gap-3 items-center text-center">
      <Lock size={22} className="text-primary" />
      <div><div className="font-semibold">{erp.session.userName.split(' (')[0]}</div><div className="text-xs text-muted">Screen locked{mins > 0 ? ` · idle limit ${mins} min` : ''} · enter your PIN</div></div>
      <div className="flex gap-2 h-6" aria-label="PIN">{Array.from({ length: Math.max(4, pin.length) }).map((_, i) => <span key={i} className={cx('w-3 h-3 rounded-full border border-line mt-1.5', i < pin.length && 'bg-primary border-primary')} />)}</div>
      {err && <div className="text-xs text-danger" data-testid="unlock-error">{err}</div>}
      <div className="grid grid-cols-3 gap-2 w-full">{['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((k, i) => k === '' ? <span key={`g${i}`} /> : <button key={k} type="button" data-testid={`unlock-${k === '⌫' ? 'del' : k}`} onClick={() => key(k)} className="btn btn-outline min-h-[44px] text-lg num">{k}</button>)}</div>
      <button type="button" onClick={() => void tryUnlock(pin)} disabled={pin.length < 4} className="btn btn-primary w-full" data-testid="unlock-btn">Unlock</button>
      <button type="button" onClick={() => { setLocked(false); erp.setSession({ loggedIn: false }) }} className="btn btn-ghost btn-sm text-muted"><LogOut size={13} /> Sign out instead</button>
      <Num className="text-2xs text-muted">{erp.session.deviceId}</Num>
    </div>
  </div>
}
