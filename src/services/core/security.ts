import { db } from '../db'
import type { Device } from '../schemas'
import type { Policies } from '../policies'
import { audit, touch, type OpCtx } from './ops'

/**
 * Security core (RAW-16 §12) · PIN hashing + attempt limiting + lockout, device registry, session record, audit tools.
 * Everything here is the OFFLINE / device-side layer. Production authorisation is enforced by the Laravel API
 * (Sanctum tokens, server-issued device ids, IP/geo rules); a frontend setting is never a substitute for that.
 */
export function fnv(s: string): string { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0 } return h.toString(16).padStart(8, '0') }
export async function sha256Hex(s: string): Promise<string> {
  const c = globalThis.crypto
  if (c?.subtle) { const buf = await c.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('') }
  return `fnv:${fnv(s)}${fnv([...s].reverse().join(''))}`
}
export function randomSalt(len = 16): string { const c = globalThis.crypto; if (c?.getRandomValues) { const a = new Uint8Array(len); c.getRandomValues(a); return [...a].map((b) => b.toString(16).padStart(2, '0')).join('') } return Math.random().toString(36).slice(2) + Date.now().toString(36) }
export const hashPin = (pin: string, salt: string) => sha256Hex(`hbc-pin:${salt}:${pin}`)

/* ───────── Manager PIN: attempts + lockout ───────── */
export interface PinState { fails: number; lockedUntil?: number; lastFailAt?: number; lastOkAt?: number }
const PIN_KEY = 'security:pin'
export async function getPinState(): Promise<PinState> { return ((await db.meta.get(PIN_KEY))?.value as PinState | undefined) ?? { fails: 0 } }
async function putPinState(s: PinState) { await db.meta.put({ key: PIN_KEY, value: s }); touch('meta') }
export type PinVerdict = { ok: true } | { ok: false; reason: 'wrong' | 'locked' | 'unset'; remaining: number; lockedUntil?: number }
export const pinPolicy = (sec: Policies['security']) => ({ max: Math.max(1, sec.pinMaxAttempts ?? 5), lockMin: Math.max(1, sec.pinLockoutMinutes ?? 15) })
export async function pinMatches(pin: string, sec: Policies['security']): Promise<boolean> { if (sec.managerPinHash) return (await hashPin(pin, sec.managerPinSalt ?? '')) === sec.managerPinHash; return !!sec.managerPin && pin === sec.managerPin }
/** Verify the Manager PIN with attempt counting and lockout. Every outcome is audited. */
export async function verifyManagerPin(ctx: OpCtx, pin: string, reason: string): Promise<PinVerdict> {
  const sec = ctx.policies.security; const { max, lockMin } = pinPolicy(sec); const st = await getPinState(); const now = Date.now()
  if (st.lockedUntil && st.lockedUntil > now) { await audit(ctx, 'Manager PIN blocked (locked)', 'security', undefined, reason); return { ok: false, reason: 'locked', remaining: 0, lockedUntil: st.lockedUntil } }
  if (!sec.managerPinHash && !sec.managerPin) return { ok: false, reason: 'unset', remaining: 0 }
  if (await pinMatches(pin, sec)) { await putPinState({ fails: 0, lastOkAt: now }); await audit(ctx, 'Manager PIN used', 'security', undefined, reason); return { ok: true } }
  const fails = (st.lockedUntil && st.lockedUntil <= now ? 0 : st.fails) + 1
  if (fails >= max) { const until = now + lockMin * 60000; await putPinState({ fails, lockedUntil: until, lastFailAt: now }); await audit(ctx, 'Manager PIN locked', 'security', undefined, `${fails} failed attempts · locked ${lockMin} min · ${reason}`); return { ok: false, reason: 'locked', remaining: 0, lockedUntil: until } }
  await putPinState({ ...st, fails, lastFailAt: now }); await audit(ctx, 'Manager PIN failed', 'security', undefined, `attempt ${fails}/${max} · ${reason}`)
  return { ok: false, reason: 'wrong', remaining: max - fails }
}
export async function clearPinLock(ctx: OpCtx) { await putPinState({ fails: 0 }); await audit(ctx, 'Manager PIN lock cleared', 'security') }
/** New PIN → salted SHA-256. The caller stores the patch in policies; the legacy plain PIN is blanked. */
export async function managerPinPatch(ctx: OpCtx, pin: string): Promise<{ managerPinHash: string; managerPinSalt: string; managerPin: string }> {
  if (!/^\d{4,8}$/.test(pin)) throw new Error('PIN must be 4–8 digits')
  const salt = randomSalt(); const hash = await hashPin(pin, salt)
  await audit(ctx, 'Manager PIN changed', 'security', undefined, 'stored as salted hash')
  return { managerPinHash: hash, managerPinSalt: salt, managerPin: '' }
}
/** Idle-lock unlock: the user's own PIN when set (same attempt budget), otherwise the Manager PIN. */
export async function verifyUnlock(ctx: OpCtx, pin: string, userPin: string | undefined): Promise<PinVerdict> {
  if (!userPin) return verifyManagerPin(ctx, pin, 'screen unlock')
  const st = await getPinState(); const now = Date.now(); const { max, lockMin } = pinPolicy(ctx.policies.security)
  if (st.lockedUntil && st.lockedUntil > now) return { ok: false, reason: 'locked', remaining: 0, lockedUntil: st.lockedUntil }
  if (pin === userPin) { await putPinState({ fails: 0, lastOkAt: now }); await audit(ctx, 'Screen unlocked', 'security', undefined, 'user PIN'); return { ok: true } }
  const fails = st.fails + 1
  if (fails >= max) { const until = now + lockMin * 60000; await putPinState({ fails, lockedUntil: until, lastFailAt: now }); await audit(ctx, 'Unlock locked', 'security', undefined, `${fails} failed attempts`); return { ok: false, reason: 'locked', remaining: 0, lockedUntil: until } }
  await putPinState({ ...st, fails, lastFailAt: now }); await audit(ctx, 'Unlock failed', 'security', undefined, `attempt ${fails}/${max}`)
  return { ok: false, reason: 'wrong', remaining: max - fails }
}

/* ───────── Devices ───────── */
export function deviceDescriptor() {
  const n = typeof navigator !== 'undefined' ? navigator : undefined; const ua = n?.userAgent ?? ''
  const os = /Android/i.test(ua) ? 'Android' : /iPhone|iPad/i.test(ua) ? 'iOS' : /Windows/i.test(ua) ? 'Windows' : /Mac OS/i.test(ua) ? 'macOS' : /Linux/i.test(ua) ? 'Linux' : 'Unknown'
  const browser = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser'
  const touch = typeof window !== 'undefined' && ('ontouchstart' in window || (n?.maxTouchPoints ?? 0) > 0)
  const scr = typeof screen !== 'undefined' ? `${screen.width}×${screen.height}` : ''
  const platform: Device['platform'] = os === 'Android' ? 'android' : os === 'iOS' ? 'ios' : os === 'Windows' || os === 'macOS' || os === 'Linux' ? 'desktop' : 'web'
  return { os, browser, touch, screen: scr, lang: n?.language ?? '', tz: Intl.DateTimeFormat().resolvedOptions().timeZone ?? '', platform }
}
/** Hash of the descriptor — a HINT shown in the device list so the Owner notices a changed machine. Never an auth factor. */
export function descriptorFingerprint(d = deviceDescriptor()) { return fnv(`${d.os}|${d.browser}|${d.screen}|${d.lang}|${d.tz}|${d.touch}`) }
export async function registerThisDevice(ctx: OpCtx, s: { deviceId: string; userName: string; branchId: string }): Promise<Device> {
  const d = deviceDescriptor(); const fp = descriptorFingerprint(d); const now = Date.now(); const prev = await db.devices.get(s.deviceId)
  const approved = prev?.approved ?? !ctx.policies.security.deviceApprovalRequired
  const row: Device = { id: s.deviceId, name: prev?.name ?? `${d.browser} on ${d.os}${d.screen ? ` · ${d.screen}` : ''}`, platform: d.platform, fingerprint: fp, approved, branchId: s.branchId, userName: s.userName, lastSeen: now, registeredAt: prev?.registeredAt ?? now, locked: prev?.locked ?? false }
  await db.devices.put(row); touch('devices', [row.id])
  if (!prev) await audit(ctx, 'Device registered', 'device', row.id, `${row.name} · ${approved ? 'auto-approved' : 'awaiting approval'}`)
  else if (prev.fingerprint && prev.fingerprint !== fp) await audit(ctx, 'Device fingerprint changed', 'device', row.id, `${prev.fingerprint} → ${fp}`)
  return row
}
export async function renameDevice(ctx: OpCtx, id: string, name: string) { await db.devices.update(id, { name }); await audit(ctx, 'Device renamed', 'device', id, name); touch('devices', [id]) }
export async function forgetDevice(ctx: OpCtx, id: string) { await db.devices.delete(id); await audit(ctx, 'Device removed', 'device', id); touch('devices', [id]) }
export const trustExpired = (d: Pick<Device, 'lastSeen'>, trustDays: number) => trustDays > 0 && Date.now() - d.lastSeen > trustDays * 86400000

/* ───────── Session record ───────── */
export interface SessionRecord { startedAt: number; lastActiveAt: number; user: string; deviceId: string; locks: number }
const SESSION_KEY = 'security:session'
export async function getSession(): Promise<SessionRecord | null> { return ((await db.meta.get(SESSION_KEY))?.value as SessionRecord | undefined) ?? null }
export async function startSession(user: string, deviceId: string) { const v: SessionRecord = { startedAt: Date.now(), lastActiveAt: Date.now(), user, deviceId, locks: 0 }; await db.meta.put({ key: SESSION_KEY, value: v }) }
let lastTouch = 0
export async function touchSession() { const now = Date.now(); if (now - lastTouch < 30000) return; lastTouch = now; const s = await getSession(); if (s) await db.meta.put({ key: SESSION_KEY, value: { ...s, lastActiveAt: now } }) }
export async function bumpSessionLocks() { const s = await getSession(); if (s) await db.meta.put({ key: SESSION_KEY, value: { ...s, locks: s.locks + 1 } }) }
export const sessionExpired = (s: SessionRecord | null, maxHours: number) => !!s && maxHours > 0 && Date.now() - s.startedAt > maxHours * 3600000

/* ───────── Audit tools ───────── */
export function verifyAuditChain(rowsDesc: { hash?: string; prevHash?: string; id?: number }[]): { ok: boolean; checked: number; brokenAt?: number } {
  const asc = [...rowsDesc].reverse(); let checked = 0
  for (let i = 1; i < asc.length; i++) { const a = asc[i - 1]!, b = asc[i]!; if (b.prevHash && a.hash) { checked++; if (b.prevHash !== a.hash) return { ok: false, checked, brokenAt: b.id } } }
  return { ok: true, checked }
}
export async function purgeAudit(ctx: OpCtx, olderThanDays: number): Promise<number> { const cutoff = Date.now() - Math.max(1, olderThanDays) * 86400000; const n = await db.audit.where('ts').below(cutoff).delete(); await audit(ctx, 'Audit log purged', 'security', undefined, `${n} events older than ${olderThanDays} days`); touch('audit'); return n }
export function auditCsv(rows: { ts: number; action: string; entity: string; entityId?: string; detail?: string; user: string; role: string; branchId?: string; deviceId?: string; hash?: string }[]): string {
  const esc = (v: unknown) => { const s = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
  return ['when,action,entity,record,detail,user,role,branch,device,hash', ...rows.map((r) => [new Date(r.ts).toISOString(), r.action, r.entity, r.entityId, r.detail, r.user, r.role, r.branchId, r.deviceId, r.hash].map(esc).join(','))].join('\n')
}
export async function securitySummary(hours = 24) {
  const ev = await db.audit.where('ts').above(Date.now() - hours * 3600000).toArray(); const c = (re: RegExp) => ev.filter((e) => re.test(e.action)).length
  return { events: ev.length, failedPin: c(/PIN failed|Unlock failed/i), lockouts: c(/locked$/i), pinUsed: c(/PIN used/i), logins: c(/^Login$/i), newDevices: c(/Device registered/i), unlocks: c(/Screen unlocked/i), settingChanges: c(/Setting changed/i) }
}
/* ───────── IP rules (validated here, enforced by the API server) ───────── */
export function parseCidr(s: string): { ok: boolean; reason?: string } {
  const m = s.trim().match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?:\/(\d{1,2}))?$/)
  if (!m) return { ok: false, reason: 'Use a.b.c.d or a.b.c.d/24' }
  for (let i = 1; i <= 4; i++) if (Number(m[i]) > 255) return { ok: false, reason: 'Octets go up to 255' }
  if (m[5] !== undefined && Number(m[5]) > 32) return { ok: false, reason: 'Prefix goes up to /32' }
  return { ok: true }
}
