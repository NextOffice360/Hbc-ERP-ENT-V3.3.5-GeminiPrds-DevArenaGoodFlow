import { beforeAll, describe, expect, it, vi } from 'vitest'
import { DEFAULT_AUDIO, configureAudio, eventGain, isMuted, setDeviceMuted } from '@/lib/sound'

// node has no localStorage: the device mute flag lives there in the browser, so the test provides a minimal in-memory shim
beforeAll(() => { const m = new Map<string, string>(); vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, String(v)) }, removeItem: (k: string) => { m.delete(k) }, clear: () => m.clear(), key: () => null, get length() { return m.size } }) })

describe('audio gain chain (RAW-16 §3)', () => {
  it('100 % master → full event gain; 0 % → silent; the chain is proportional', () => {
    configureAudio({ ...DEFAULT_AUDIO, sfxVolume: 100 })
    expect(eventGain('success')).toBe(1)
    configureAudio({ ...DEFAULT_AUDIO, sfxVolume: 0 })
    expect(eventGain('success')).toBe(0)
    configureAudio({ ...DEFAULT_AUDIO, sfxVolume: 50, events: { success: { enabled: true, volume: 50 } } })
    expect(eventGain('success')).toBeCloseTo(0.25, 5)
    expect(eventGain('error')).toBeCloseTo(0.5, 5)
  })
  it('event switch, master switch, global mute and device mute each silence the event', () => {
    configureAudio({ ...DEFAULT_AUDIO, sfxVolume: 80, events: { scan: { enabled: false } } })
    expect(eventGain('scan')).toBe(0); expect(eventGain('tap')).toBeCloseTo(0.8, 5)
    configureAudio({ ...DEFAULT_AUDIO, sfxEnabled: false }); expect(eventGain('tap')).toBe(0)
    configureAudio({ ...DEFAULT_AUDIO, muted: true }); expect(isMuted()).toBe(true); expect(eventGain('tap')).toBe(0)
    configureAudio({ ...DEFAULT_AUDIO }); setDeviceMuted(true); expect(eventGain('tap')).toBe(0); setDeviceMuted(false); expect(eventGain('tap')).toBeCloseTo(0.7, 5)
  })
  it('an explicit volume override (live preview while dragging) wins over the stored master', () => {
    configureAudio({ ...DEFAULT_AUDIO, sfxVolume: 10 })
    expect(eventGain('success', 1)).toBe(1); expect(eventGain('success', 0.3)).toBeCloseTo(0.3, 5)
  })
})
