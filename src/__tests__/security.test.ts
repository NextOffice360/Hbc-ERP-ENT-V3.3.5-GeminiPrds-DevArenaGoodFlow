import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/services/db'
import { DEFAULT_POLICIES } from '@/services/policies'
import type { OpCtx } from '@/services/core/ops'
import { auditCsv, clearPinLock, hashPin, managerPinPatch, parseCidr, pinMatches, verifyAuditChain, verifyManagerPin, verifyUnlock } from '@/services/core/security'

const ctxWith = (security: Partial<typeof DEFAULT_POLICIES.security>): OpCtx => ({ user: 'Tester', role: 'owner', branchId: 'main', deviceId: 'T1', online: true, policies: { ...DEFAULT_POLICIES, security: { ...DEFAULT_POLICIES.security, ...security } } })

describe('security core', () => {
  beforeEach(async () => { await db.meta.clear(); await db.audit.clear() })
  it('hashes PINs with a salt (same PIN, different salt → different hash) and matches hashed or legacy plain PINs', async () => {
    const a = await hashPin('1234', 'salt-a'), b = await hashPin('1234', 'salt-b')
    expect(a).not.toBe(b); expect(a).toHaveLength(64)
    expect(await pinMatches('1234', { ...DEFAULT_POLICIES.security, managerPin: '1234' })).toBe(true)
    expect(await pinMatches('1234', { ...DEFAULT_POLICIES.security, managerPin: '', managerPinHash: a, managerPinSalt: 'salt-a' })).toBe(true)
    expect(await pinMatches('9999', { ...DEFAULT_POLICIES.security, managerPin: '', managerPinHash: a, managerPinSalt: 'salt-a' })).toBe(false)
  })
  it('counts failed attempts, locks after the configured maximum and audits every outcome', async () => {
    const ctx = ctxWith({ managerPin: '4321', pinMaxAttempts: 3, pinLockoutMinutes: 15 })
    expect(await verifyManagerPin(ctx, '0000', 'test')).toMatchObject({ ok: false, reason: 'wrong', remaining: 2 })
    expect(await verifyManagerPin(ctx, '0000', 'test')).toMatchObject({ ok: false, reason: 'wrong', remaining: 1 })
    const locked = await verifyManagerPin(ctx, '0000', 'test')
    expect(locked).toMatchObject({ ok: false, reason: 'locked' })
    if (!locked.ok) expect((locked.lockedUntil ?? 0) - Date.now()).toBeGreaterThan(14 * 60000)
    expect(await verifyManagerPin(ctx, '4321', 'test')).toMatchObject({ ok: false, reason: 'locked' })
    await clearPinLock(ctx)
    expect(await verifyManagerPin(ctx, '4321', 'test')).toEqual({ ok: true })
    const actions = (await db.audit.toArray()).map((e) => e.action)
    expect(actions).toEqual(expect.arrayContaining(['Manager PIN failed', 'Manager PIN locked', 'Manager PIN blocked (locked)', 'Manager PIN lock cleared', 'Manager PIN used']))
  })
  it('rotates the PIN into a salted hash and blanks the plain value', async () => {
    const ctx = ctxWith({})
    const patch = await managerPinPatch(ctx, '246810')
    expect(patch.managerPin).toBe(''); expect(patch.managerPinHash).toHaveLength(64); expect(patch.managerPinSalt.length).toBeGreaterThan(8)
    await expect(managerPinPatch(ctx, '12')).rejects.toThrow(/4–8 digits/)
  })
  it('unlock uses the user PIN when present and shares the attempt budget', async () => {
    const ctx = ctxWith({ managerPin: '1234', pinMaxAttempts: 2 })
    expect(await verifyUnlock(ctx, '1111', '5555')).toMatchObject({ ok: false, remaining: 1 })
    expect(await verifyUnlock(ctx, '5555', '5555')).toEqual({ ok: true })
    expect(await verifyUnlock(ctx, '1234', undefined)).toEqual({ ok: true })
  })
  it('verifies the audit hash chain and reports where it breaks', () => {
    const asc = [{ id: 1, hash: 'a' }, { id: 2, prevHash: 'a', hash: 'b' }, { id: 3, prevHash: 'b', hash: 'c' }]
    expect(verifyAuditChain([...asc].reverse())).toEqual({ ok: true, checked: 2 })
    const broken = [{ id: 1, hash: 'a' }, { id: 2, prevHash: 'x', hash: 'b' }]
    expect(verifyAuditChain([...broken].reverse())).toMatchObject({ ok: false, brokenAt: 2 })
  })
  it('CSV export escapes commas and quotes; CIDR validation accepts ranges and rejects junk', () => {
    const csv = auditCsv([{ ts: 0, action: 'Setting changed', entity: 'policy', detail: 'a, "b"', user: 'Owner', role: 'owner' }])
    expect(csv.split('\n')[1]).toContain('"a, ""b"""')
    expect(parseCidr('192.168.1.0/24').ok).toBe(true); expect(parseCidr('10.0.0.5').ok).toBe(true)
    expect(parseCidr('300.1.1.1').ok).toBe(false); expect(parseCidr('abc').ok).toBe(false); expect(parseCidr('1.2.3.4/40').ok).toBe(false)
  })
})
