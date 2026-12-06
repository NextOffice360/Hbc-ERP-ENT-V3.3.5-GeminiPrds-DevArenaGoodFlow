import { useEffect, useMemo, useState } from 'react'
import { startSession } from '@/services/core/security'
import { LOGO } from '@/lib/brand'
import { Check, ChevronRight, Delete, KeyRound, Lock, LogIn, ShieldCheck, Sparkles, User, Users, Wrench } from 'lucide-react'
import { cx } from '@/lib/format'
import { Num, useT } from '@/i18n'
import { useErp } from '@/services/ErpContext'
import { useUsers } from '@/services/live'
import { usePolicies } from '@/services/policiesContext'
import { useTheme } from '@/theme/ThemeProvider'
import { LANGS } from '@/theme/tokens'
import { ActionButton } from '@/components/primitives'
import { DEMO_USERS } from '@/services/permissions'
import type { Role } from '@/services/schemas'

type Department = 'all' | 'management' | 'counter' | 'warehouse' | 'partners'

const DEPT_MAP: Record<Role, Department> = {
  owner: 'management',
  manager: 'management',
  accountant: 'management',
  cashier: 'counter',
  field_salesman: 'counter',
  warehouse: 'warehouse',
  driver: 'warehouse',
  support: 'warehouse',
  supplier: 'partners',
  dealer: 'partners',
  referral: 'partners',
}

const ROLE_COLORS: Record<Role, string> = {
  owner: 'bg-amber-500/15 text-amber-500 border-amber-500/30',
  manager: 'bg-primary/15 text-primary border-primary/30',
  accountant: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30',
  cashier: 'bg-sky-500/15 text-sky-500 border-sky-500/30',
  field_salesman: 'bg-indigo-500/15 text-indigo-500 border-indigo-500/30',
  warehouse: 'bg-orange-500/15 text-orange-500 border-orange-500/30',
  driver: 'bg-cyan-500/15 text-cyan-500 border-cyan-500/30',
  support: 'bg-pink-500/15 text-pink-500 border-pink-500/30',
  supplier: 'bg-violet-500/15 text-violet-500 border-violet-500/30',
  dealer: 'bg-teal-500/15 text-teal-500 border-teal-500/30',
  referral: 'bg-rose-500/15 text-rose-500 border-rose-500/30',
}

/**
 * Enterprise-Grade Executive Login Screen (RAW-21).
 * Features:
 * - Brand-focused automotive luxury styling with dark aesthetic and subtle glow accents.
 * - Department-categorized staff switcher (Management, Counter & Sales, Warehouse, Partners).
 * - Full physical keyboard navigation: numbers 0-9 & Numpad type PIN, Backspace deletes, Enter submits, Arrow keys switch staff!
 * - Tactile keypad feedback with animated PIN pulse dots.
 * - Hardware Device ID & local cryptographic vault security badge.
 */
export function LoginScreen() {
  const t = useT()
  const erp = useErp()
  const theme = useTheme()
  const { policies } = usePolicies()
  const rawUsers = useUsers()

  const allUsers = useMemo(() => {
    return rawUsers.length
      ? rawUsers
      : Object.entries(DEMO_USERS).map(([role, name]) => ({
          id: `usr-${role}`,
          name,
          role: role as keyof typeof DEMO_USERS,
          pin: '1234',
          active: true,
          branchIds: ['main'],
        }))
  }, [rawUsers])

  const [dept, setDept] = useState<Department>('all')
  const [userId, setUserId] = useState<string>('usr-owner')
  const [pin, setPin] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const activeUsers = useMemo(() => {
    return allUsers.filter((u) => u.active !== false && (dept === 'all' || DEPT_MAP[u.role] === dept))
  }, [allUsers, dept])

  const user = allUsers.find((u) => u.id === userId) ?? allUsers[0]

  const login = async (candidate?: string) => {
    const enteredPin = candidate !== undefined ? candidate : pin
    const u = user ?? { id: 'usr-owner', name: DEMO_USERS.owner, role: 'owner' as const, pin: '1234', branchIds: ['main'] }
    if (u.pin && enteredPin !== u.pin) {
      setErr('Incorrect PIN. Please re-enter.')
      setPin('')
      return
    }
    setBusy(true)
    try {
      erp.setSession({
        loggedIn: true,
        role: u.role,
        userName: u.name,
        userId: u.id,
        branchId: u.branchIds?.includes(erp.session.branchId) ? erp.session.branchId : u.branchIds?.[0] ?? 'main',
      })
      await erp.adapter.audit({
        action: 'Login',
        entity: 'user',
        entityId: u.id,
        user: u.name,
        role: u.role,
        branchId: erp.session.branchId,
        deviceId: erp.session.deviceId,
      })
      void erp.commands.security.registerThisDevice({ deviceId: erp.session.deviceId, userName: u.name, branchId: erp.session.branchId }).catch(() => undefined)
      void startSession(u.name, erp.session.deviceId).catch(() => undefined)
    } finally {
      setBusy(false)
    }
  }

  const handleKey = (k: string) => {
    setErr('')
    if (k === '⌫') {
      setPin((p) => p.slice(0, -1))
    } else if (pin.length < 6) {
      const next = pin + k
      setPin(next)
    }
  }

  // Full Physical Keyboard Navigation Support
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Numbers 0-9 (main keyboard and numpad)
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault()
        handleKey(e.key)
      } else if (e.code.startsWith('Numpad') && /^[0-9]$/.test(e.code.slice(6))) {
        e.preventDefault()
        handleKey(e.code.slice(6))
      } else if (e.key === 'Backspace') {
        e.preventDefault()
        handleKey('⌫')
      } else if (e.key === 'Enter') {
        e.preventDefault()
        if (pin.length >= 4 || !user?.pin) {
          login(pin)
        }
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        const idx = activeUsers.findIndex((u) => u.id === userId)
        if (idx >= 0) {
          const nextIdx = e.key === 'ArrowDown' ? (idx + 1) % activeUsers.length : (idx - 1 + activeUsers.length) % activeUsers.length
          setUserId(activeUsers[nextIdx]!.id)
          setPin('')
          setErr('')
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [pin, user, activeUsers, userId]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="h-full min-h-screen grid place-items-center p-3 sm:p-6 bg-gradient-to-br from-bg via-surface-2/30 to-bg relative overflow-hidden" data-testid="login">
      {/* Background ambient automotive glow */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-accent/10 rounded-full blur-3xl pointer-events-none" />

      <div className="card w-full max-w-4xl grid md:grid-cols-[1.25fr_1fr] shadow-2xl border-line/80 overflow-hidden relative z-10 backdrop-blur-md">
        {/* Left Side: Brand & Staff Roster */}
        <div className="p-6 sm:p-8 flex flex-col gap-5 border-b md:border-b-0 md:border-e border-line/70 bg-surface/80">
          {/* Brand Crest Header */}
          <div className="flex items-center gap-3.5 pb-3 border-b border-line/60">
            <div className="relative group">
              <img src={LOGO} alt={policies.company.name} className="w-12 h-12 rounded-hbc-lg shadow-md ring-2 ring-primary/30" />
              <span className="absolute -bottom-1 -end-1 w-3.5 h-3.5 rounded-full bg-success ring-2 ring-surface" title="System Online" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-bold text-lg text-ink tracking-tight flex items-center gap-2">
                <span>{policies.company.name}</span>
                <span className="chip bg-primary/15 text-primary !text-2xs !py-0.5 font-semibold">ERP v3.3.5</span>
              </div>
              <div className="text-xs text-muted leading-snug mt-0.5">
                {policies.company.tagline || 'Auto Parts · Wholesale · Retail · Fleet POS'}
              </div>
            </div>
          </div>

          {/* Department Filter Tabs */}
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted flex items-center gap-1.5">
              <Users size={13} className="text-primary" />
              <span>Select Staff Profile</span>
            </div>
            <div className="inline-flex rounded-hbc-sm bg-surface-2 p-0.5 text-2xs border border-line/60">
              {(['all', 'management', 'counter', 'warehouse'] as Department[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDept(d)}
                  className={cx(
                    'px-2 py-0.5 rounded capitalize transition-colors',
                    dept === d ? 'bg-surface shadow-xs text-primary font-medium' : 'text-muted hover:text-ink'
                  )}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          {/* Staff Cards Grid */}
          <div className="grid sm:grid-cols-2 gap-2 max-h-[44vh] overflow-y-auto pe-1.5 -me-1.5 focus:outline-none" tabIndex={0} aria-label="Staff selection grid">
            {activeUsers.map((u) => {
              const isSelected = userId === u.id
              const roleClr = ROLE_COLORS[u.role] ?? 'bg-surface-2 text-muted border-line'
              return (
                <button
                  key={u.id}
                  type="button"
                  data-testid={`login-user-${u.role}`}
                  onClick={() => {
                    setUserId(u.id)
                    setPin('')
                    setErr('')
                  }}
                  className={cx(
                    'p-2.5 rounded-hbc-md text-start flex items-center gap-3 transition-all duration-150 border relative group cursor-pointer select-none',
                    isSelected
                      ? 'bg-primary/10 border-primary ring-2 ring-primary/25 shadow-sm'
                      : 'bg-surface-2/40 border-line/60 hover:bg-surface-2 hover:border-line hover:scale-[1.01]'
                  )}
                >
                  <div
                    className={cx(
                      'w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm shrink-0 shadow-xs border',
                      roleClr
                    )}
                  >
                    {u.name.slice(0, 1)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-sm text-ink truncate leading-tight flex items-center justify-between">
                      <span className="truncate">{u.name.split(' (')[0]}</span>
                      {isSelected && <Check size={14} className="text-primary shrink-0 ms-1" />}
                    </div>
                    <div className="text-2xs text-muted truncate mt-0.5 flex items-center gap-1.5">
                      <span>{t(`role.${u.role}`)}</span>
                      {u.pin && (
                        <span className="num opacity-60">· PIN <Num>{u.pin}</Num></span>
                      )}
                    </div>
                  </div>
                </button>
              )
            })}
          </div>

          {/* Language Switcher Bar */}
          <div className="pt-2 border-t border-line/60 flex items-center justify-between gap-2 mt-auto">
            <span className="text-2xs text-muted">Language:</span>
            <div className="inline-flex rounded-hbc-sm bg-surface-2 p-0.5 text-xs border border-line">
              {LANGS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => theme.setLang(l.id)}
                  className={cx(
                    'px-2.5 py-1 rounded-hbc-xs transition-colors',
                    theme.prefs.lang === l.id ? 'bg-surface shadow-xs text-primary font-medium' : 'text-muted hover:text-ink'
                  )}
                >
                  <span className={l.id === 'ur' ? 'ur font-medium' : ''}>{l.native}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Side: Security Terminal & PIN Authentication */}
        <div className="p-6 sm:p-8 flex flex-col items-center justify-between gap-4 bg-surface-2/50 relative">
          {/* Active Profile Info */}
          <div className="flex flex-col items-center text-center gap-1.5 w-full">
            <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-primary to-accent text-white flex items-center justify-center text-xl font-bold shadow-lg ring-4 ring-primary/20">
              {user?.name ? user.name.slice(0, 1) : <User size={24} />}
            </div>
            <div className="font-bold text-base text-ink tracking-tight mt-1">{user?.name.split(' (')[0] ?? 'Staff Login'}</div>
            <div className="flex items-center gap-1.5">
              <span className={cx('chip text-2xs px-2 py-0.5 font-medium border', ROLE_COLORS[user?.role ?? 'cashier'])}>
                {t(`role.${user?.role ?? 'cashier'}`)}
              </span>
              <span className="chip bg-surface-2 text-muted text-2xs">Branch: {erp.session.branchId || 'Main'}</span>
            </div>
          </div>

          {/* PIN Input Dots */}
          <div className="flex flex-col items-center gap-1.5 w-full">
            <div className="flex items-center justify-center gap-3 h-8 px-4" aria-label="Security PIN display">
              {Array.from({ length: Math.max(4, pin.length) }).map((_, i) => (
                <span
                  key={i}
                  className={cx(
                    'w-3.5 h-3.5 rounded-full transition-all duration-150 border',
                    i < pin.length
                      ? 'bg-primary border-primary scale-110 shadow-sm shadow-primary/40'
                      : 'bg-surface border-line/80'
                  )}
                />
              ))}
            </div>
            {err ? (
              <div className="text-xs text-danger font-medium animate-pulse" data-testid="login-error">
                {err}
              </div>
            ) : (
              <div className="text-2xs text-muted flex items-center gap-1">
                <KeyRound size={11} className="opacity-70" />
                <span>Type on keyboard or use keypad below</span>
              </div>
            )}
          </div>

          {/* Tactile Keypad */}
          <div className="grid grid-cols-3 gap-2 w-full max-w-[240px]">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((k, i) =>
              k === '' ? (
                <span key={`gap-${i}`} />
              ) : (
                <button
                  key={`pad-${k}`}
                  type="button"
                  data-testid={`pin-${k === '⌫' ? 'del' : k}`}
                  onClick={() => handleKey(k)}
                  className="btn btn-outline h-12 text-lg font-semibold num hover:border-primary/60 hover:bg-surface active:scale-95 transition-all shadow-xs"
                >
                  {k === '⌫' ? <Delete size={18} /> : k}
                </button>
              )
            )}
          </div>

          {/* Sign In Action Button */}
          <div className="w-full flex flex-col gap-2.5">
            <ActionButton
              onClick={() => login(pin)}
              icon={<LogIn size={16} />}
              block
              size="lg"
              disabled={busy || (!!user?.pin && pin.length < 4)}
              disabledReason={pin.length < 4 ? 'Enter 4-digit PIN' : undefined}
              className="font-semibold shadow-md hover:shadow-lg transition-shadow"
            >
              {busy ? 'Authenticating...' : 'Sign in'}
            </ActionButton>

            {/* Cryptographic Vault & Device Status Strip */}
            <div className="p-2 rounded-hbc-xs bg-surface/60 border border-line/40 text-center text-2xs text-muted flex items-center justify-center gap-2">
              <ShieldCheck size={12} className="text-success shrink-0" />
              <span className="truncate">
                Hardware Device: <Num className="font-mono">{erp.session.deviceId}</Num>
              </span>
              <span>·</span>
              <span className="text-success font-medium">Vault Secure</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
