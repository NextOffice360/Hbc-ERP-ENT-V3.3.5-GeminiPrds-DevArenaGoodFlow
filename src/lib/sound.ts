/**
 * Audio engine v3 (RAW-15 §4 · RAW-16 §3) · sound effects + background music, fully policy-driven (`policies.audio`), no audio assets required.
 * - Gain chain: event gain × master volume → master GainNode → DynamicsCompressor → speakers. 100 % is loud and clean (peak ≈ −3 dBFS), 0 % silent.
 * - Sound library: 20 named, tagged, synthesised sounds (`SOUND_CATALOGUE`), each with classic / soft / retro timbres; events map to a
 *   library default, any catalogue sound (`cat:<id>`) or an uploaded custom clip (data URL ≤ 300 KB, decoded once).
 * - Categories: Effects (sfxEnabled / sfxVolume), Notifications (the `notifications` policy: per-kind switches + volume, passed in by the toast host),
 *   Music (own switch + volume). Global mute = policy `audio.muted` (Owner) or the per-device mute (localStorage) — either silences everything.
 * - Music: four synthesised tracks (calm pad, soft rain, lo-fi pulse, morning) + custom files; play / pause / stop / next / prev / preview,
 *   loop & shuffle, playlist; a singleton, so playback survives navigation; starts after the first user gesture (browser autoplay policy).
 * Facade kept for callers: `sfx.success() / error() / tap() / scan() / notify()` (gated by the device token ui.sounds), `sfx.play(kind, vol)`
 * (policy bypass used by toasts / scanner), `sfx.sale()`, `sfx.keypad()`, `sfx.preview(...)`.
 */
export type SfxEvent = 'success' | 'error' | 'warning' | 'info' | 'notify' | 'scan' | 'scanFail' | 'tap' | 'sale' | 'keypad'
export type SoundLibrary = 'classic' | 'soft' | 'retro'
export interface AudioEventPref { enabled: boolean; volume: number; sound?: string }
export interface MusicPrefs { enabled: boolean; volume: number; source: 'calm' | 'builtin' | 'custom'; track?: string; customId?: string; loop?: boolean; shuffle?: boolean; playlist?: string[] }
export interface AudioPrefs {
  muted?: boolean; sfxEnabled: boolean; sfxVolume: number; library: SoundLibrary
  events: Record<string, Partial<AudioEventPref>>
  customSounds: { id: string; name: string; dataUrl: string; bytes?: number }[]
  music: MusicPrefs
}
export const SFX_EVENTS: { id: SfxEvent; label: string; hint: string; category: 'effects' | 'notifications' }[] = [
  { id: 'success', label: 'Success', hint: 'Saved, posted, completed', category: 'notifications' }, { id: 'error', label: 'Error', hint: 'Failed action, blocked rule', category: 'notifications' }, { id: 'warning', label: 'Warning', hint: 'Needs attention', category: 'notifications' },
  { id: 'info', label: 'Information', hint: 'Neutral notices', category: 'notifications' }, { id: 'notify', label: 'Notification', hint: 'Bell / approval / message', category: 'notifications' }, { id: 'scan', label: 'Scan OK', hint: 'Barcode recognised', category: 'effects' },
  { id: 'scanFail', label: 'Scan unknown', hint: 'Code not found', category: 'effects' }, { id: 'tap', label: 'Tap', hint: 'Confirmed destructive action', category: 'effects' }, { id: 'sale', label: 'Sale complete', hint: 'Counter POS payment', category: 'effects' }, { id: 'keypad', label: 'Keypad key', hint: 'Touch keypad presses', category: 'effects' },
]
export const SOUND_LIBRARIES: { id: SoundLibrary; label: string; hint: string }[] = [
  { id: 'classic', label: 'Classic', hint: 'Crisp, short sine tones' }, { id: 'soft', label: 'Soft', hint: 'Lower, mellow, longer decay' }, { id: 'retro', label: 'Retro', hint: '8-bit square-wave blips' },
]
export const DEFAULT_AUDIO: AudioPrefs = { muted: false, sfxEnabled: true, sfxVolume: 70, library: 'classic', events: {}, customSounds: [], music: { enabled: false, volume: 30, source: 'calm', track: 'calm', loop: true, shuffle: false, playlist: [] } }

const MUTE_KEY = 'hbc.audio.muted'
let prefs: AudioPrefs = DEFAULT_AUDIO
let ctx: AudioContext | null = null
let master: GainNode | null = null
let gestured = false
const buffers = new Map<string, Promise<AudioBuffer | null>>()
const listeners = new Set<() => void>()
if (typeof window !== 'undefined') { const arm = () => { gestured = true; window.removeEventListener('pointerdown', arm); window.removeEventListener('keydown', arm); music.sync() }; window.addEventListener('pointerdown', arm); window.addEventListener('keydown', arm) }

function audio(): AudioContext | null {
  try {
    if (!ctx) {
      const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext; ctx = new C()
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.knee.value = 18; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.12
      master = ctx.createGain(); master.gain.value = 1; master.connect(comp); comp.connect(ctx.destination)
    }
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch { return null }
}
const out = () => master ?? audio()?.destination ?? null
export const isDeviceMuted = () => { try { return localStorage.getItem(MUTE_KEY) === '1' } catch { return false } }
export const isMuted = () => isDeviceMuted() || !!prefs.muted
export function setDeviceMuted(m: boolean) { try { localStorage.setItem(MUTE_KEY, m ? '1' : '0') } catch { /* ignore */ } music.sync(); listeners.forEach((l) => l()) }
export function configureAudio(p: Partial<AudioPrefs> | undefined) {
  const prevIds = new Set(prefs.customSounds.map((c) => c.id))
  prefs = { ...DEFAULT_AUDIO, ...(p ?? {}), music: { ...DEFAULT_AUDIO.music, ...(p?.music ?? {}) }, events: p?.events ?? {}, customSounds: p?.customSounds ?? [] }
  for (const id of prevIds) if (!prefs.customSounds.some((c) => c.id === id)) buffers.delete(id)
  music.sync(); listeners.forEach((l) => l())
}
export const getAudioPrefs = () => prefs
export const subscribeAudio = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
/** Legacy device token: html[data-sounds="subtle"] (ui.sounds). UI feedback tones (tap, success…) respect it; policy-driven events do not. */
export const soundsEnabled = () => typeof document !== 'undefined' && document.documentElement.dataset.sounds === 'subtle'

/* ── synthesis helpers (amplitude 0–1 relative to full scale; master + compressor keep it clean) ── */
type Variant = SoundLibrary
const AMP = 0.55 // peak amplitude at 100 % — audible on laptop speakers, no clipping through the compressor
function tone(freq: number, ms: number, g: number, type: OscillatorType = 'sine', at = 0, slideTo?: number) {
  const a = audio(); const dest = out(); if (!a || !dest || g <= 0) return
  const o = a.createOscillator(); const gn = a.createGain(); o.type = type; o.frequency.value = freq; o.connect(gn); gn.connect(dest)
  const t0 = a.currentTime + at
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + ms / 1000)
  gn.gain.setValueAtTime(0.0001, t0); gn.gain.exponentialRampToValueAtTime(Math.min(1, g), t0 + 0.012); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + ms / 1000)
  o.start(t0); o.stop(t0 + ms / 1000 + 0.03)
}
let noiseBuf: AudioBuffer | null = null
function noise(ms: number, g: number, filterHz: number, at = 0, type: BiquadFilterType = 'lowpass') {
  const a = audio(); const dest = out(); if (!a || !dest || g <= 0) return
  if (!noiseBuf) { noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1 }
  const src = a.createBufferSource(); src.buffer = noiseBuf; src.loop = true
  const f = a.createBiquadFilter(); f.type = type; f.frequency.value = filterHz
  const gn = a.createGain(); src.connect(f); f.connect(gn); gn.connect(dest)
  const t0 = a.currentTime + at; gn.gain.setValueAtTime(0.0001, t0); gn.gain.exponentialRampToValueAtTime(Math.min(1, g), t0 + 0.01); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + ms / 1000)
  src.start(t0); src.stop(t0 + ms / 1000 + 0.05)
}
/** Timbre per library: classic = sine as written, soft = one octave down + longer, retro = square + shorter. */
const V = (v: Variant) => ({ type: (v === 'retro' ? 'square' : v === 'soft' ? 'sine' : 'sine') as OscillatorType, f: v === 'soft' ? 0.5 : 1, d: v === 'soft' ? 1.8 : v === 'retro' ? 0.7 : 1, a: v === 'retro' ? 0.7 : 1 })
const T = (v: Variant, freq: number, ms: number, g: number, at = 0, slideTo?: number) => { const k = V(v); tone(freq * k.f, ms * k.d, g * k.a, k.type, at * k.d, slideTo ? slideTo * k.f : undefined) }

export interface CatalogueSound { id: string; name: string; tags: string[]; play: (g: number, v: Variant) => void }
export const SOUND_CATALOGUE: CatalogueSound[] = [
  { id: 'chime2', name: 'Chime · two notes', tags: ['chime', 'success', 'notify'], play: (g, v) => { T(v, 880, 90, g); T(v, 1320, 120, g * 0.9, 0.08) } },
  { id: 'chime3', name: 'Chime · three notes', tags: ['chime', 'success', 'sale'], play: (g, v) => { T(v, 784, 80, g); T(v, 988, 80, g, 0.09); T(v, 1319, 160, g, 0.18) } },
  { id: 'bell', name: 'Bell', tags: ['bell', 'notify'], play: (g, v) => { T(v, 1047, 260, g); T(v, 2093, 180, g * 0.35, 0.01); T(v, 1568, 120, g * 0.25, 0.02) } },
  { id: 'ding', name: 'Ding', tags: ['notify', 'info', 'short'], play: (g, v) => T(v, 1175, 140, g) },
  { id: 'pop', name: 'Pop', tags: ['tap', 'click', 'short'], play: (g, v) => T(v, 520, 40, g, 0, 180) },
  { id: 'click', name: 'Click', tags: ['tap', 'keypad', 'short'], play: (g) => noise(18, g * 0.9, 3200, 0, 'highpass') },
  { id: 'tick', name: 'Tick', tags: ['keypad', 'short'], play: (g, v) => T(v, 1500, 16, g * 0.6) },
  { id: 'blip', name: 'Blip', tags: ['scan', 'retro'], play: (g, v) => T(v, 1760, 45, g, 0, 2200) },
  { id: 'beep', name: 'Scanner beep', tags: ['scan'], play: (g, v) => T(v, 1320, 70, g) },
  { id: 'buzz', name: 'Buzz', tags: ['error', 'scan fail'], play: (g, v) => tone(220 * V(v).f, 170, g * 0.9, 'square') },
  { id: 'thud', name: 'Thud', tags: ['error', 'low'], play: (g, v) => { T(v, 220, 150, g, 0, 110); noise(60, g * 0.5, 400) } },
  { id: 'warnDouble', name: 'Warning · double', tags: ['warning'], play: (g, v) => { T(v, 523, 90, g); T(v, 440, 120, g, 0.11) } },
  { id: 'softWarn', name: 'Soft warning', tags: ['warning', 'soft'], play: (g, v) => T(v, 392, 240, g * 0.9) },
  { id: 'cash', name: 'Cash register', tags: ['sale', 'success'], play: (g, v) => { noise(40, g * 0.6, 2500, 0, 'highpass'); T(v, 1568, 90, g * 0.8, 0.05); T(v, 2093, 180, g * 0.7, 0.13) } },
  { id: 'coin', name: 'Coin', tags: ['sale', 'success'], play: (g, v) => { T(v, 988, 60, g); T(v, 1319, 220, g, 0.06) } },
  { id: 'whoosh', name: 'Whoosh', tags: ['info', 'notify', 'noise'], play: (g) => noise(260, g * 0.7, 1800, 0, 'bandpass') },
  { id: 'lowError', name: 'Low error', tags: ['error', 'soft'], play: (g, v) => T(v, 196, 260, g, 0, 140) },
  { id: 'arpUp', name: 'Arpeggio up', tags: ['success', 'sale'], play: (g, v) => { [523, 659, 784, 1047].forEach((f, i) => T(v, f, 70, g, i * 0.06)) } },
  { id: 'arpDown', name: 'Arpeggio down', tags: ['error', 'warning'], play: (g, v) => { [784, 659, 523, 392].forEach((f, i) => T(v, f, 80, g, i * 0.07)) } },
  { id: 'knock', name: 'Knock', tags: ['notify', 'noise'], play: (g) => { noise(50, g, 900); noise(50, g * 0.8, 900, 0.14) } },
]
/** Library defaults per event (every library uses the same catalogue with its own timbre). */
const LIB_DEFAULT: Record<SfxEvent, string> = { success: 'chime2', error: 'thud', warning: 'warnDouble', info: 'ding', notify: 'bell', scan: 'beep', scanFail: 'buzz', tap: 'pop', sale: 'chime3', keypad: 'tick' }
export const catalogueFor = (id: string) => SOUND_CATALOGUE.find((s) => s.id === id)

async function decode(id: string): Promise<AudioBuffer | null> {
  const a = audio(); if (!a) return null
  if (!buffers.has(id)) buffers.set(id, (async () => { try { const c = prefs.customSounds.find((x) => x.id === id); if (!c) return null; const res = await fetch(c.dataUrl); return await a.decodeAudioData(await res.arrayBuffer()) } catch { return null } })())
  return buffers.get(id)!
}
export function dropSoundCache(id?: string) { if (id) buffers.delete(id); else buffers.clear() }
async function playBuffer(id: string, gain: number) { const a = audio(); const dest = out(); const buf = await decode(id); if (!a || !dest || !buf) return false; const src = a.createBufferSource(); const g = a.createGain(); g.gain.value = Math.max(0.01, Math.min(1, gain)); src.buffer = buf; src.connect(g); g.connect(dest); src.start(); return true }

/** Effective gain for an event (0 = silent): global/device mute → master switch → event switch → master × event volume. */
export function eventGain(ev: SfxEvent, override?: number): number {
  if (isMuted() || !prefs.sfxEnabled) return 0
  const e = prefs.events[ev]; if (e?.enabled === false) return 0
  const m = override !== undefined ? override : prefs.sfxVolume / 100
  return Math.max(0, Math.min(1, m * ((e?.volume ?? 100) / 100)))
}
/** Play an event with the configured library / catalogue / custom sound. `opts.volume` (0–1) overrides the master volume; `force` ignores switches (not the mute). */
export function playEvent(ev: SfxEvent, opts: { volume?: number; library?: SoundLibrary; sound?: string | null; force?: boolean } = {}) {
  const gain = opts.force ? Math.max(0.05, opts.volume ?? prefs.sfxVolume / 100) : eventGain(ev, opts.volume)
  if (gain <= 0 || (opts.force && isMuted() && !opts.volume)) return
  if (master) master.gain.value = 1
  const sound = opts.sound === undefined ? prefs.events[ev]?.sound : opts.sound
  const lib = opts.library ?? prefs.library
  const synth = (id?: string) => (catalogueFor(id ?? LIB_DEFAULT[ev]) ?? catalogueFor(LIB_DEFAULT[ev]))!.play(gain * AMP, lib)
  if (sound && sound.startsWith('cat:')) synth(sound.slice(4))
  else if (sound) void playBuffer(sound, gain).then((ok) => { if (!ok) synth() })
  else synth()
}
let lastPreview = 0
/** Live volume feedback while dragging a slider: a short tick at the new level, at most every 120 ms. */
export function previewVolume(volume01: number) { const now = Date.now(); if (now - lastPreview < 120) return; lastPreview = now; catalogueFor('tick')!.play(Math.max(0.02, Math.min(1, volume01)) * AMP, prefs.library) }

/* ── background music ── */
export interface MusicTrack { id: string; name: string; hint: string; builtin: true }
export const MUSIC_TRACKS: MusicTrack[] = [
  { id: 'calm', name: 'Calm pad', hint: 'Slow warm chord, breathing volume', builtin: true },
  { id: 'rain', name: 'Soft rain', hint: 'Filtered noise with a gentle swell', builtin: true },
  { id: 'lofi', name: 'Lo-fi pulse', hint: 'Four mellow chords, 70 bpm', builtin: true },
  { id: 'morning', name: 'Morning', hint: 'Light pentatonic arpeggio', builtin: true },
]
const music = (() => {
  let nodes: { stop: () => void; gain: GainNode } | null = null
  let el: HTMLAudioElement | null = null
  let current: string | null = null
  let paused = false
  const vol = () => (prefs.music.volume / 100) * 0.35
  const playlist = (): string[] => (prefs.music.playlist && prefs.music.playlist.length ? prefs.music.playlist : [...MUSIC_TRACKS.map((t) => t.id), ...prefs.customSounds.map((c) => c.id)])
  const activeTrack = () => prefs.music.source === 'custom' ? (prefs.music.customId ?? null) : (prefs.music.track ?? 'calm')
  const mkGain = () => { const a = audio()!; const g = a.createGain(); g.gain.value = 0.0001; g.connect(out()!); g.gain.exponentialRampToValueAtTime(Math.max(0.001, vol()), a.currentTime + 2); return g }
  const startBuiltin = (id: string) => {
    const a = audio(); if (!a || !out()) return
    stopNodes()
    const gain = mkGain(); const timers: number[] = []; const oscs: AudioScheduledSourceNode[] = []
    if (id === 'calm') {
      [196, 246.9, 293.7, 392].forEach((f, i) => { const o = a.createOscillator(); o.type = i % 2 ? 'triangle' : 'sine'; o.frequency.value = f; o.detune.value = i * 3; o.connect(gain); o.start(); oscs.push(o) })
      const lfo = a.createOscillator(); const lg = a.createGain(); lfo.frequency.value = 0.08; lg.gain.value = vol() * 0.35; lfo.connect(lg); lg.connect(gain.gain); lfo.start(); oscs.push(lfo)
    } else if (id === 'rain') {
      if (!noiseBuf) { noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1 }
      const src = a.createBufferSource(); src.buffer = noiseBuf; src.loop = true; const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; src.connect(f); f.connect(gain); src.start(); oscs.push(src)
      const lfo = a.createOscillator(); const lg = a.createGain(); lfo.frequency.value = 0.05; lg.gain.value = vol() * 0.4; lfo.connect(lg); lg.connect(gain.gain); lfo.start(); oscs.push(lfo)
    } else {
      const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = id === 'lofi' ? 1200 : 2400; lp.connect(gain)
      const chords = id === 'lofi' ? [[261.6, 329.6, 392, 493.9], [220, 261.6, 329.6, 392], [174.6, 220, 261.6, 329.6], [196, 246.9, 293.7, 349.2]] : [[261.6, 293.7, 329.6, 392, 440], [329.6, 392, 440, 523.3, 587.3]]
      const step = id === 'lofi' ? 0.43 : 0.3; let bar = 0; let n = 0
      const schedule = () => { const t0 = a.currentTime + 0.05; const chord = chords[bar % chords.length]!; for (let i = 0; i < 8; i++) { const f = chord[(n + i) % chord.length]!; const o = a.createOscillator(); const g = a.createGain(); o.type = id === 'lofi' ? 'triangle' : 'sine'; o.frequency.value = f * (i % 3 === 2 ? 2 : 1); o.connect(g); g.connect(lp); const t = t0 + i * step; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + step * 1.6); o.start(t); o.stop(t + step * 1.7) } bar++; n += 3 }
      schedule(); timers.push(window.setInterval(schedule, step * 8 * 1000))
    }
    nodes = { gain, stop: () => { timers.forEach((t) => window.clearInterval(t)); const now = a.currentTime; gain.gain.cancelScheduledValues(now); gain.gain.setValueAtTime(gain.gain.value, now); gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.8); window.setTimeout(() => oscs.forEach((o) => { try { o.stop() } catch { /* done */ } }), 900) } }
    current = id; paused = false; listeners.forEach((l) => l())
  }
  const stopNodes = () => { if (nodes) { nodes.stop(); nodes = null } }
  const startCustom = (id: string) => { const c = prefs.customSounds.find((x) => x.id === id); if (!c) return; stopNodes(); if (!el) { el = new Audio(); el.addEventListener('ended', () => { if (playlist().length > 1) next(); else if (prefs.music.loop !== false) { el!.currentTime = 0; void el!.play() } }) } if (el.src !== c.dataUrl) el.src = c.dataUrl; el.loop = false; el.volume = Math.min(1, prefs.music.volume / 100); void el.play().catch(() => undefined); current = id; paused = false; listeners.forEach((l) => l()) }
  const stopCustom = () => { if (el) { el.pause(); el.currentTime = 0 } }
  const start = (id?: string) => { if (isMuted()) return; const track = id ?? activeTrack(); if (!track) return; if (MUSIC_TRACKS.some((t) => t.id === track)) { stopCustom(); startBuiltin(track) } else { startCustom(track) } }
  const stop = () => { stopNodes(); stopCustom(); current = null; paused = false; listeners.forEach((l) => l()) }
  const pause = () => { if (!current) return; stopNodes(); if (el) el.pause(); paused = true; listeners.forEach((l) => l()) }
  const resume = () => { if (!current) { start(); return } if (MUSIC_TRACKS.some((t) => t.id === current)) startBuiltin(current); else { void el?.play(); paused = false; listeners.forEach((l) => l()) } }
  const next = (dir: 1 | -1 = 1) => { const list = playlist(); if (!list.length) return; let idx = list.indexOf(current ?? activeTrack() ?? ''); if (prefs.music.shuffle && list.length > 1) { let r = idx; while (r === idx) r = Math.floor(Math.random() * list.length); idx = r } else idx = (idx + dir + list.length) % list.length; start(list[idx]!) }
  const playing = () => !!nodes || !!(el && !el.paused && !el.ended)
  const sync = () => {
    if (!prefs.music.enabled || isMuted()) { if (playing()) stop(); return }
    if (nodes) { const a = audio(); if (a) nodes.gain.gain.linearRampToValueAtTime(Math.max(0.001, vol()), a.currentTime + 0.3) }
    if (el && !el.paused) el.volume = Math.min(1, prefs.music.volume / 100)
    if (!playing() && !paused && gestured) start()
  }
  let previewTimer = 0
  const preview = (id: string) => { const was = current; const wasPlaying = playing(); window.clearTimeout(previewTimer); start(id); previewTimer = window.setTimeout(() => { if (wasPlaying && was) start(was); else stop() }, 4000) }
  return { start, stop, pause, resume, next: () => next(1), prev: () => next(-1), preview, playing, sync, state: () => ({ playing: playing(), paused, track: current, gestured }) }
})()
export const bgMusic = { play: (id?: string) => music.start(id), start: (id?: string) => music.start(id), stop: music.stop, pause: music.pause, resume: music.resume, next: music.next, prev: music.prev, preview: music.preview, playing: music.playing, state: music.state }

/* ── backward-compatible facade ── */
export const sfx = {
  /** Policy-driven play (notifications / scanner): `vol` 0–1 overrides the master volume, event switches and mutes still apply. */
  play(kind: 'success' | 'error' | 'notify' | 'scan' | 'tap' | 'warning' | 'info' | 'sale' | 'keypad' | 'scanFail', vol: number) { playEvent(kind, { volume: vol }) },
  success() { if (soundsEnabled()) playEvent('success') },
  error() { if (soundsEnabled()) playEvent('error') },
  tap() { if (soundsEnabled()) playEvent('tap') },
  scan(ok = true) { if (soundsEnabled()) playEvent(ok ? 'scan' : 'scanFail') },
  notify() { if (soundsEnabled()) playEvent('notify') },
  sale() { playEvent('sale') },
  keypad() { if (soundsEnabled()) playEvent('keypad') },
  /** Preview from the Theme Studio regardless of switches (device / global mute still wins unless a volume is forced). */
  preview(kind: SfxEvent, library?: SoundLibrary, sound?: string | null, volume?: number) { playEvent(kind, { library, sound, volume, force: true }) },
  /** Preview a catalogue sound by id at a given volume (0–1). */
  previewCatalogue(id: string, volume = prefs.sfxVolume / 100, library?: SoundLibrary) { catalogueFor(id)?.play(Math.max(0.02, volume) * AMP, library ?? prefs.library) },
}
