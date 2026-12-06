import { useMemo, useState } from 'react'
import { Download, Fingerprint, KeyRound, Lock, MonitorSmartphone, ScrollText, ShieldCheck, Trash2 } from 'lucide-react'
import { cx, fmtDateTime, fmtRelative } from '@/lib/format'
import { Num } from '@/i18n'
import { Row, type SP } from './powerRow'
import { Section } from '@/components/shared'
import { AiAssistButton } from '@/components/shared/AiAssist'
import { useErp } from '@/services/ErpContext'
import { usePolicies } from '@/services/policiesContext'
import { useAuditLog, useDevices } from '@/services/live'
import { useLiveQuery } from '@/lib/hooks'
import { useWorkspace } from '@/shell/WorkspaceContext'
import { ActionButton, Badge, Input, NumberInput, Segmented, Textarea, Toggle, useToast } from '@/components/primitives'
import { auditCsv, descriptorFingerprint, getPinState, getSession, parseCidr, securitySummary, trustExpired, verifyAuditChain, type PinState, type SessionRecord } from '@/services/core/security'

/** Power Panel → Security & devices v2 (RAW-16 §12): hashed PIN + attempts/lockout, idle lock & sessions, device registry, IP rules, audit retention/export/verify. */
export function SecuritySection({ p, S }: SP) {
  const erp = useErp(); const toast = useToast(); const { set } = usePolicies(); const { open } = useWorkspace()
  const devices = useDevices(); const audit = useAuditLog(5000)
  const pinState = useLiveQuery<PinState>(() => getPinState(), [], { fails: 0 })
  const session = useLiveQuery<SessionRecord | null>(() => getSession(), [], null)
  const summary = useLiveQuery(() => securitySummary(24), [audit.length], { events: 0, failedPin: 0, lockouts: 0, pinUsed: 0, logins: 0, newDevices: 0, unlocks: 0, settingChanges: 0 })
  const [pin1, setPin1] = useState(''); const [pin2, setPin2] = useState('')
  const [chain, setChain] = useState<string>('')
  const [ranges, setRanges] = useState<string | null>(null)
  const sec = p.security; const locked = !!pinState.lockedUntil && pinState.lockedUntil > Date.now()
  const myFp = useMemo(() => descriptorFingerprint(), [])
  const badRanges = (ranges ?? sec.ipRules.ranges.join('\n')).split('\n').map((s) => s.trim()).filter(Boolean).filter((s) => !parseCidr(s).ok)
  const changePin = async () => {
    if (pin1 !== pin2) { toast({ kind: 'warning', title: 'PINs do not match' }); return }
    try { const patch = await erp.commands.security.managerPinPatch(pin1); await set('security', { ...sec, ...patch }); setPin1(''); setPin2(''); toast({ kind: 'success', title: 'Manager PIN changed', detail: 'Stored as a salted hash on every device' }) } catch (e) { toast({ kind: 'error', title: e instanceof Error ? e.message : String(e) }) }
  }
  return (
    <div className="flex flex-col gap-6 text-sm">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs" data-testid="security-summary"><div className="panel p-2"><div className="label">Failed PINs · 24 h</div><div className={cx('text-lg font-semibold num', summary.failedPin >= 3 && 'text-danger')}>{summary.failedPin}</div></div><div className="panel p-2"><div className="label">Lockouts · 24 h</div><div className="text-lg font-semibold num">{summary.lockouts}</div></div><div className="panel p-2"><div className="label">New devices · 24 h</div><div className="text-lg font-semibold num">{summary.newDevices}</div></div><div className="panel p-2 flex items-center justify-between gap-2"><div><div className="label">Logins · unlocks</div><div className="text-lg font-semibold num">{summary.logins} · {summary.unlocks}</div></div><AiAssistButton iconOnly label="Security digest" context={{ screen: 'security', title: 'Security & devices' }} testId="security-ai" /></div></div>

      <Section title="Manager PIN" description="Authorises discount / return / price overrides and unlocks the screen for staff without their own PIN. Attempts are counted on this device and every outcome is in the audit log." icon={<KeyRound size={14} />} testId="security-pin">
        <Row label="Storage"><Badge tone={sec.managerPinHash ? 'success' : 'warning'} dot><span data-testid="pin-storage">{sec.managerPinHash ? 'salted SHA-256 hash' : 'legacy plain PIN — rotate it below'}</span></Badge>{sec.managerPin && !sec.managerPinHash && <span className="text-xs text-muted">current PIN is the shipped default until you change it</span>}</Row>
        <Row label="Change PIN" hint="4–8 digits · stored as a hash, never shown again"><Input type="password" inputMode="numeric" value={pin1} onChange={(e) => setPin1(e.target.value.replace(/\D/g, '').slice(0, 8))} placeholder="New PIN" className="!w-32 num" data-testid="pin-new" /><Input type="password" inputMode="numeric" value={pin2} onChange={(e) => setPin2(e.target.value.replace(/\D/g, '').slice(0, 8))} placeholder="Repeat" className="!w-32 num" data-testid="pin-repeat" /><ActionButton size="sm" onClick={changePin} disabled={pin1.length < 4 || pin2.length < 4} disabledReason="Enter the new PIN twice" data-testid="pin-change">Save PIN</ActionButton></Row>
        <Row label="Attempts & lockout" hint="After this many wrong PINs the prompt locks for the given minutes"><label className="flex items-center gap-1 text-xs"><NumberInput value={sec.pinMaxAttempts} kind="plain" min={1} max={20} onChange={(v) => S('security.pinMaxAttempts', Math.max(1, v))} className="w-16 !min-h-[28px]" data-testid="pin-max" /> attempts</label><label className="flex items-center gap-1 text-xs">lock <NumberInput value={sec.pinLockoutMinutes} kind="plain" min={1} max={1440} onChange={(v) => S('security.pinLockoutMinutes', Math.max(1, v))} className="w-16 !min-h-[28px]" /> min</label><Badge tone={locked ? 'danger' : pinState.fails ? 'warning' : 'success'} dot><span data-testid="pin-state">{locked ? `locked until ${new Date(pinState.lockedUntil!).toLocaleTimeString()}` : pinState.fails ? `${pinState.fails} failed attempt${pinState.fails > 1 ? 's' : ''}` : 'no failed attempts'}</span></Badge>{(locked || pinState.fails > 0) && <ActionButton size="sm" variant="ghost" onClick={() => erp.commands.security.clearPinLock()} data-testid="pin-clear">Clear</ActionButton>}</Row>
        <Row label="PIN validity window (minutes)" hint="How long one authorisation covers follow-up actions in the same cart"><NumberInput value={sec.pinWindowMinutes} kind="plain" onChange={(v) => S('security.pinWindowMinutes', v)} className="w-24" /></Row>
      </Section>

      <Section title="Sessions & idle lock" icon={<Lock size={14} />} testId="security-session">
        <Row label="Idle lock (minutes, 0 = off)" hint="No pointer / key / touch for this long locks the screen; unlock with the user's PIN"><NumberInput value={sec.sessionIdleLockMinutes} kind="plain" min={0} max={240} onChange={(v) => S('security.sessionIdleLockMinutes', v)} className="w-24" data-testid="idle-minutes" /><ActionButton size="sm" variant="outline" onClick={() => window.dispatchEvent(new Event('hbc:lock'))} icon={<Lock size={12} />} data-testid="lock-now">Lock now</ActionButton></Row>
        <Row label="Session limit (hours, 0 = off)" hint="Shown on the login screen when exceeded; the API server enforces token lifetime"><NumberInput value={sec.sessionMaxHours} kind="plain" min={0} max={168} onChange={(v) => S('security.sessionMaxHours', v)} className="w-24" /></Row>
        <Row label="This session" testId="session-row"><span className="text-xs text-muted">{session ? <>started {fmtRelative(session.startedAt)} · active {fmtRelative(session.lastActiveAt)} · <Num>{session.locks}</Num> lock{session.locks === 1 ? '' : 's'} · {session.user}</> : 'no session record yet (sign in again)'}</span></Row>
      </Section>

      <Section title="Devices" description="Every browser / app that signs in registers here with a server-style device id. Approval gates selling; the fingerprint is only a hint that the machine changed — never an authentication factor." icon={<MonitorSmartphone size={14} />} testId="security-devices" actions={<Toggle size="sm" checked={sec.deviceApprovalRequired} onChange={(v) => S('security.deviceApprovalRequired', v)} label="New devices need approval" testId="device-approval" />}>
        <Row label="Trust period (days, 0 = never expires)" hint="Devices not seen for this long show as expired and should be re-approved"><NumberInput value={sec.deviceTrustDays} kind="plain" min={0} max={3650} onChange={(v) => S('security.deviceTrustDays', v)} className="w-24" /></Row>
        <div className="card overflow-x-auto"><table className="w-full text-xs"><thead><tr className="table-head"><th className="px-2 py-1.5 text-start">Device</th><th className="px-2 py-1.5 text-start">Platform</th><th className="px-2 py-1.5 text-start">User · branch</th><th className="px-2 py-1.5 text-start">Fingerprint</th><th className="px-2 py-1.5 text-start">Last seen</th><th className="px-2 py-1.5">Status</th><th className="px-2 py-1.5" /></tr></thead><tbody>
          {devices.map((d) => { const mine = d.id === erp.session.deviceId; const expired = trustExpired(d, sec.deviceTrustDays); return <tr key={d.id} className={cx('border-t border-line/60', mine && 'bg-primary/5')} data-testid={`device-${d.id}`}>
            <td className="px-2 py-1"><Input defaultValue={d.name} key={d.name} onBlur={(e) => { if (e.target.value !== d.name) void erp.commands.security.renameDevice(d.id, e.target.value) }} className="!min-h-[26px] text-xs !w-48" /><Num className="block text-muted">{d.id}{mine ? ' · this device' : ''}</Num></td>
            <td className="px-2 py-1">{d.platform}</td><td className="px-2 py-1">{d.userName ?? '—'} · {d.branchId ?? '—'}</td>
            <td className="px-2 py-1"><Num className={cx('font-mono', mine && d.fingerprint !== myFp && 'text-warning')} title={mine && d.fingerprint !== myFp ? 'Changed since registration' : undefined}>{d.fingerprint || '—'}</Num></td>
            <td className="px-2 py-1 whitespace-nowrap">{fmtRelative(d.lastSeen)}</td>
            <td className="px-2 py-1 text-center"><Badge tone={d.locked ? 'danger' : expired ? 'warning' : d.approved ? 'success' : 'warning'} dot>{d.locked ? 'blocked' : expired ? 'trust expired' : d.approved ? 'approved' : 'pending'}</Badge></td>
            <td className="px-2 py-1 text-end whitespace-nowrap"><span className="inline-flex gap-1">{d.approved && !d.locked ? <ActionButton size="sm" variant="ghost" onClick={() => erp.commands.admin.approveDevice(d.id, false)} disabled={!erp.can('devices.approve')} data-testid={`device-revoke-${d.id}`}>Revoke</ActionButton> : <ActionButton size="sm" variant="success" onClick={() => erp.commands.admin.approveDevice(d.id, true)} disabled={!erp.can('devices.approve')} data-testid={`device-approve-${d.id}`}>Approve</ActionButton>}{!mine && <ActionButton size="sm" variant="ghost" confirmDialog={{ title: `Forget device ${d.name}?`, tone: 'warning', confirmLabel: 'Forget' }} onClick={() => erp.commands.security.forgetDevice(d.id)} disabled={!erp.can('devices.approve')} icon={<Trash2 size={12} />}>{''}</ActionButton>}</span></td>
          </tr> })}
          {devices.length === 0 && <tr><td colSpan={7} className="px-3 py-4 text-center text-muted">No devices registered yet — sign in once to register this one.</td></tr>}
        </tbody></table></div>
        <div className="text-2xs text-muted flex items-center gap-1"><Fingerprint size={11} /> Your descriptor hash: <Num>{myFp}</Num> · Production device ids and approvals are issued by the API server (Sanctum); this list is the offline mirror.</div>
      </Section>

      <Section title="IP / geo rules" description="Enforced by the API server for every request. Edit the list here; it is pushed with the policies. Offline sales on an approved device are never blocked by IP rules." icon={<ShieldCheck size={14} />} testId="security-ip">
        <Row label="IP / geo rules"><Toggle checked={sec.ipGeoRules} onChange={(v) => S('security.ipGeoRules', v)} label="Enabled on the server" /><Segmented size="sm" value={sec.ipRules.mode} onChange={(v) => S('security.ipRules', { ...sec.ipRules, mode: v })} options={[{ value: 'allow', label: 'Allow only these' }, { value: 'deny', label: 'Deny these' }]} /></Row>
        <Row label="Ranges" hint="One per line · a.b.c.d or CIDR a.b.c.d/24"><div className="flex flex-col gap-1 w-full max-w-md"><Textarea value={ranges ?? sec.ipRules.ranges.join('\n')} onChange={(e) => setRanges(e.target.value)} onBlur={() => { if (ranges !== null) { const list = ranges.split('\n').map((s) => s.trim()).filter(Boolean); if (list.every((s) => parseCidr(s).ok)) { S('security.ipRules', { ...sec.ipRules, ranges: list }); setRanges(null) } } }} className="!min-h-[64px] num text-xs" placeholder={'203.0.113.0/24\n198.51.100.7'} data-testid="ip-ranges" />{badRanges.length > 0 && <span className="text-xs text-danger">Invalid: {badRanges.join(', ')} — {parseCidr(badRanges[0]!).reason}</span>}<span className="text-2xs text-muted">{sec.ipRules.ranges.length} range{sec.ipRules.ranges.length === 1 ? '' : 's'} saved</span></div></Row>
      </Section>

      <Section title="Audit log" icon={<ScrollText size={14} />} testId="security-audit" actions={<button type="button" onClick={() => open('audit')} className="btn btn-outline btn-sm">Open audit log</button>}>
        <Row label="Audit hash chain" hint="Each event hashes the previous one; the server re-hashes with SHA-256"><Toggle checked={sec.auditHashChain} onChange={(v) => S('security.auditHashChain', v)} /><ActionButton size="sm" variant="outline" onClick={() => { const r = verifyAuditChain(audit); setChain(r.ok ? `✓ chain intact · ${r.checked} links checked` : `✗ broken at event #${r.brokenAt} after ${r.checked} links`) }} data-testid="audit-verify">Verify now</ActionButton>{chain && <span className={cx('text-xs', chain.startsWith('✓') ? 'text-success' : 'text-danger')} data-testid="audit-verify-result">{chain}</span>}</Row>
        <Row label="Retention (days)" hint="Older events are removed from this device; the server keeps its own retention"><NumberInput value={sec.auditRetentionDays} kind="plain" min={7} max={3650} onChange={(v) => S('security.auditRetentionDays', v)} className="w-24" /><ActionButton size="sm" variant="ghost" confirmDialog={{ title: `Remove audit events older than ${sec.auditRetentionDays} days from this device?`, tone: 'danger', confirmLabel: 'Purge' }} onClick={async () => { const n = await erp.commands.security.purgeAudit(sec.auditRetentionDays); toast({ kind: 'info', title: `${n} events purged` }) }} data-testid="audit-purge">Purge older</ActionButton></Row>
        <Row label="Export" hint={`${audit.length} events on this device`}><button type="button" onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([auditCsv(audit)], { type: 'text/csv;charset=utf-8' })); a.download = `audit-${new Date().toISOString().slice(0, 10)}.csv`; a.click() }} className="btn btn-outline btn-sm" data-testid="audit-export"><Download size={13} /> CSV</button><span className="text-xs text-muted">newest {audit[0] ? fmtDateTime(audit[0].ts) : '—'}</span></Row>
      </Section>
      <div className="text-xs text-muted">Tokens and user secrets never live in the browser beyond the session; production login is issued by the API (Laravel Sanctum) with the device id header. Authorisation and sensitive validation are enforced server-side — these settings configure that enforcement and the offline mirror, they do not replace it.</div>
    </div>
  )
}
