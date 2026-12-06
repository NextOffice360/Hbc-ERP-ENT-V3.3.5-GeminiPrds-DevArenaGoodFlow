import { useEffect, useMemo, useRef, useState } from 'react'
import { Bell, Music, Pause, Play, Search, SkipBack, SkipForward, Square, Trash2, Upload, Volume2, VolumeX, Zap } from 'lucide-react'
import { cx } from '@/lib/format'
import { usePoliciesOptional } from '@/services/policiesContext'
import { useErpOptional } from '@/services/ErpContext'
import { Badge, Input, Segmented, Select, Slider, Toggle, useToastOptional } from '@/components/primitives'
import { Section } from '@/components/shared'
import { DEFAULT_AUDIO, MUSIC_TRACKS, SFX_EVENTS, SOUND_CATALOGUE, SOUND_LIBRARIES, bgMusic, dropSoundCache, isDeviceMuted, previewVolume, setDeviceMuted, sfx, subscribeAudio, type AudioPrefs, type SfxEvent, type SoundLibrary } from '@/lib/sound'

const MAX_BYTES = 300 * 1024
const MAX_FILES = 12
const NOTIF_KINDS = ['success', 'info', 'warning', 'error'] as const

/**
 * Theme Studio → Audio & sounds (also Power Panel → Audio & sounds). Owner-level policy `audio` + the `notifications` sound policy:
 * global / device mute · three categories (Effects, Notifications, Music) with their own switch + live volume · searchable sound library
 * with preview and "assign to event" · per-event enable / volume / sound · custom uploads · background music with tracks, transport,
 * loop / shuffle and independent volume. Every slider plays what you will hear while you drag it.
 */
export function AudioStudio({ compact = false }: { compact?: boolean }) {
  const pol = usePoliciesOptional()
  const erp = useErpOptional()
  const toast = useToastOptional()
  const isOwner = (erp?.session.role ?? 'owner') === 'owner'
  const a = { ...DEFAULT_AUDIO, ...((pol?.policies.audio ?? {}) as Partial<AudioPrefs>), music: { ...DEFAULT_AUDIO.music, ...((pol?.policies.audio?.music ?? {}) as Partial<AudioPrefs['music']>) } } as AudioPrefs
  const notif = pol?.policies.notifications
  const [, force] = useState(0)
  useEffect(() => subscribeAudio(() => force((n) => n + 1)), [])
  const [ms, setMs] = useState(bgMusic.state())
  useEffect(() => { const t = window.setInterval(() => setMs(bgMusic.state()), 400); return () => window.clearInterval(t) }, [])
  const fileRef = useRef<HTMLInputElement>(null)
  const [q, setQ] = useState('')
  const set = (path: string, value: unknown) => { if (!pol || !isOwner) { toast?.({ kind: 'warning', title: 'Only the Owner can change audio policy' }); return } void pol.set(path.startsWith('notifications.') ? path : `audio.${path}`, value) }
  const ev = (id: SfxEvent) => ({ enabled: true, volume: 100, ...(a.events[id] ?? {}) })
  const upload = async (f: File) => {
    if (f.size > MAX_BYTES) { toast?.({ kind: 'error', title: 'File too large', detail: `Keep clips under ${Math.round(MAX_BYTES / 1024)} KB` }); return }
    if (a.customSounds.length >= MAX_FILES) { toast?.({ kind: 'error', title: `Up to ${MAX_FILES} custom sounds` }); return }
    const dataUrl = await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(f) })
    set('customSounds', [...a.customSounds, { id: `snd-${Date.now().toString(36)}`, name: f.name.replace(/\.[a-z0-9]+$/i, ''), dataUrl, bytes: f.size }])
    toast?.({ kind: 'success', title: `Added "${f.name}"`, detail: 'Assign it to an event or use it as a music track' })
  }
  const removeSound = (id: string) => { const events = Object.fromEntries(Object.entries(a.events).map(([k, v]) => [k, v.sound === id ? { ...v, sound: undefined } : v])); dropSoundCache(id); set('customSounds', a.customSounds.filter((s) => s.id !== id)); set('events', events); if (a.music.customId === id) set('music.customId', undefined) }
  const soundOptions = useMemo(() => [{ value: '', label: `Library default · ${SOUND_LIBRARIES.find((l) => l.id === a.library)?.label}` }, ...SOUND_CATALOGUE.map((s) => ({ value: `cat:${s.id}`, label: s.name, sub: s.tags.join(' · ') })), ...a.customSounds.map((s) => ({ value: s.id, label: s.name, sub: `custom · ${Math.round((s.bytes ?? 0) / 1024)} KB` }))], [a.library, a.customSounds])
  const library = useMemo(() => { const t = q.trim().toLowerCase(); return SOUND_CATALOGUE.filter((s) => !t || s.name.toLowerCase().includes(t) || s.tags.some((x) => x.includes(t))) }, [q])
  const deviceMuted = isDeviceMuted()
  const notifOn = notif ? NOTIF_KINDS.some((k) => notif.sounds[k]) : false
  const vol01 = a.sfxVolume / 100
  const grid = compact ? 'grid-cols-1' : '[grid-template-columns:repeat(auto-fit,minmax(240px,1fr))]' // width-aware: 1 column in the 430 px studio pane, up to 3 in the Power Panel
  const tracks = [...MUSIC_TRACKS.map((t) => ({ id: t.id, name: t.name, hint: t.hint, custom: false })), ...a.customSounds.map((c) => ({ id: c.id, name: c.name, hint: `custom · ${Math.round((c.bytes ?? 0) / 1024)} KB`, custom: true }))]
  const activeTrack = a.music.source === 'custom' ? a.music.customId : (a.music.track ?? 'calm')
  return (
    <div className="flex flex-col gap-4" data-testid="audio-studio">
      {!pol && <Badge tone="warning">Audio policy needs the Owner policies context</Badge>}
      <Section title="Sound & music" description="Global switches first, then one card per category. Dragging any volume plays a tick at that level." icon={<Volume2 size={14} />} collapsible={false}
        actions={<><button type="button" onClick={() => set('muted', !a.muted)} className={cx('btn btn-sm', a.muted ? 'btn-primary' : 'btn-outline')} data-testid="audio-global-mute" aria-pressed={!!a.muted}><VolumeX size={13} /> {a.muted ? 'Everyone muted' : 'Mute everyone'}</button><button type="button" onClick={() => setDeviceMuted(!deviceMuted)} className={cx('btn btn-sm', deviceMuted ? 'btn-primary' : 'btn-outline')} data-testid="audio-device-mute" aria-pressed={deviceMuted}>{deviceMuted ? <VolumeX size={13} /> : <Volume2 size={13} />} {deviceMuted ? 'This device muted' : 'Mute this device'}</button></>}>
        <div className={cx('grid gap-3', grid)}>
          <div className="card p-3 flex flex-col gap-2" data-testid="audio-cat-effects">
            <div className="flex items-center gap-2"><Zap size={14} className="text-muted" /><span className="font-medium text-sm flex-1">Effects</span><Toggle size="sm" checked={a.sfxEnabled} onChange={(v) => set('sfxEnabled', v)} ariaLabel="Effects on" testId="audio-sfx-enabled" /></div>
            <Slider label="Volume" value={a.sfxVolume} suffix="%" onChange={(v) => { set('sfxVolume', v); previewVolume(v / 100) }} disabled={!a.sfxEnabled} />
            <div className="flex flex-col gap-1"><span className="text-xs text-muted">Library (timbre of built-in sounds)</span><Segmented size="sm" value={a.library} onChange={(v) => { set('library', v as SoundLibrary); window.setTimeout(() => sfx.preview('success', v as SoundLibrary, null, vol01), 80) }} options={SOUND_LIBRARIES.map((l) => ({ value: l.id, label: l.label, title: l.hint }))} /></div>
          </div>
          <div className="card p-3 flex flex-col gap-2" data-testid="audio-cat-notifications">
            <div className="flex items-center gap-2"><Bell size={14} className="text-muted" /><span className="font-medium text-sm flex-1">Notifications</span>{notif && <Toggle size="sm" checked={notifOn} onChange={(v) => set('notifications.sounds', { success: v, info: v, warning: v, error: v })} ariaLabel="Notification sounds on" testId="audio-notif-enabled" />}</div>
            {notif ? <><Slider label="Volume" value={notif.volume} suffix="%" onChange={(v) => { set('notifications.volume', v); previewVolume(v / 100) }} disabled={!notifOn} /><div className="flex flex-wrap gap-2 text-xs">{NOTIF_KINDS.map((k) => <Toggle key={k} size="sm" checked={notif.sounds[k]} onChange={(v) => set('notifications.sounds', { ...notif.sounds, [k]: v })} label={k} />)}</div></> : <span className="text-xs text-muted">Needs the notifications policy</span>}
          </div>
          <div className="card p-3 flex flex-col gap-2" data-testid="audio-cat-music">
            <div className="flex items-center gap-2"><Music size={14} className="text-muted" /><span className="font-medium text-sm flex-1">Background music</span><Toggle size="sm" checked={a.music.enabled} onChange={(v) => set('music.enabled', v)} ariaLabel="Music on" testId="audio-music-enabled" /></div>
            <Slider label="Volume" value={a.music.volume} suffix="%" onChange={(v) => set('music.volume', v)} disabled={!a.music.enabled} />
            <div className="flex items-center gap-1.5 text-xs"><Badge tone={ms.playing ? 'success' : 'neutral'} dot pulse={ms.playing}>{ms.playing ? 'playing' : ms.paused ? 'paused' : 'stopped'}</Badge><span className="text-muted truncate">{tracks.find((t) => t.id === (ms.track ?? activeTrack))?.name ?? '—'}</span></div>
          </div>
        </div>
      </Section>

      <Section title="Sound library" description="Twenty built-in sounds, searchable by name or tag. Preview plays at the effects volume with the selected library timbre; assign any sound to an event." icon={<Search size={14} />} collapsible defaultOpen={!compact}>
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search sounds… (chime, scan, error, soft)" data-testid="audio-library-search" className="max-w-sm" />
        <div className={cx('grid gap-1.5', compact ? 'grid-cols-1' : 'sm:grid-cols-2 xl:grid-cols-3')} data-testid="audio-library">
          {library.map((s) => <div key={s.id} className="panel px-2 py-1.5 flex items-center gap-2 text-xs" data-testid={`audio-lib-${s.id}`}><button type="button" onClick={() => sfx.previewCatalogue(s.id, vol01)} className="btn btn-ghost btn-icon-sm" aria-label={`Preview ${s.name}`}><Play size={13} /></button><span className="flex-1 min-w-0"><span className="block font-medium truncate">{s.name}</span><span className="block text-2xs text-muted truncate">{s.tags.join(' · ')}</span></span><Select size="sm" value="" onChange={(e) => { const evId = e.target.value as SfxEvent; if (evId) { set(`events.${evId}`, { ...ev(evId), sound: `cat:${s.id}` }); toast?.({ kind: 'success', title: `${s.name} → ${SFX_EVENTS.find((x) => x.id === evId)?.label}` }) } }} options={[{ value: '', label: 'Assign to…' }, ...SFX_EVENTS.map((e) => ({ value: e.id, label: e.label }))]} className="!w-32" aria-label={`Assign ${s.name}`} /></div>)}
          {library.length === 0 && <div className="text-xs text-muted">No sounds match “{q}”.</div>}
        </div>
      </Section>

      <Section title="Per-event sounds" description="Switch, volume and sound for each interaction. Volume is relative to the category volume." icon={<Volume2 size={14} />} collapsible defaultOpen={!compact}>
        <div className="flex flex-col divide-y divide-line/60">
          {SFX_EVENTS.map((e) => { const p = ev(e.id); return (
            <div key={e.id} className="grid grid-cols-[auto_minmax(110px,1fr)_minmax(150px,1.2fr)_auto] sm:grid-cols-[auto_minmax(140px,1fr)_minmax(160px,1fr)_minmax(200px,1.1fr)_auto] gap-2 items-center py-2" data-testid={`audio-event-${e.id}`}>
              <Toggle size="sm" checked={p.enabled} onChange={(v) => set(`events.${e.id}`, { ...p, enabled: v })} ariaLabel={`${e.label} on`} />
              <div className="min-w-0"><div className="text-sm truncate">{e.label} <span className="text-2xs text-muted">· {e.category}</span></div><div className="text-2xs text-muted truncate">{e.hint}</div></div>
              <div className="hidden sm:block"><Slider label="" value={p.volume} suffix="%" onChange={(v) => { set(`events.${e.id}`, { ...p, volume: v }); sfx.preview(e.id, a.library, p.sound || null, vol01 * (v / 100)) }} disabled={!p.enabled} /></div>
              <Select size="sm" value={p.sound ?? ''} onChange={(x) => set(`events.${e.id}`, { ...p, sound: x.target.value || undefined })} options={soundOptions} aria-label={`${e.label} sound`} />
              <button type="button" onClick={() => sfx.preview(e.id, a.library, p.sound || null, vol01 * (p.volume / 100))} className="btn btn-ghost btn-icon-sm" aria-label={`Preview ${e.label}`} data-testid={`audio-preview-${e.id}`}><Play size={13} /></button>
            </div>) })}
        </div>
      </Section>

      <Section title="Custom sounds" description={`Short clips (mp3 / wav / ogg, ≤ ${Math.round(MAX_BYTES / 1024)} KB each, up to ${MAX_FILES}). Stored with the policies, so every device plays the same sound.`} icon={<Upload size={14} />} collapsible
        actions={<><input ref={fileRef} type="file" accept="audio/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = '' }} /><button type="button" onClick={() => fileRef.current?.click()} className="btn btn-outline btn-sm" disabled={!isOwner} data-testid="audio-upload"><Upload size={13} /> Upload sound</button></>}>
        {a.customSounds.length === 0 ? <div className="text-xs text-muted">No custom sounds yet — the built-in library is used.</div> : (
          <div className="flex flex-col divide-y divide-line/60">{a.customSounds.map((s) => <div key={s.id} className="flex items-center gap-2 py-1.5 text-sm" data-testid={`audio-sound-${s.id}`}><Music size={14} className="text-muted" /><span className="flex-1 min-w-0 truncate">{s.name}</span><span className="text-2xs text-muted num">{Math.round((s.bytes ?? 0) / 1024)} KB</span><span className="text-2xs text-muted">{Object.values(a.events).filter((x) => x.sound === s.id).length} event(s)</span><button type="button" onClick={() => sfx.preview('notify', a.library, s.id, vol01)} className="btn btn-ghost btn-icon-sm" aria-label="Preview"><Play size={13} /></button><button type="button" onClick={() => removeSound(s.id)} className="btn btn-ghost btn-icon-sm hover:text-danger" aria-label="Delete" disabled={!isOwner}><Trash2 size={13} /></button></div>)}</div>
        )}
      </Section>

      <Section title="Background music" description="Built-in synthesised tracks (no files, no licensing) or your own uploads. Playback is one shared player: it keeps going while you move between screens. Browsers only allow sound after the first tap or key." icon={<Music size={14} />} collapsible defaultOpen={!compact}>
        <div className={cx('grid gap-4', compact ? 'grid-cols-1' : 'lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]')}>
          <div className="flex flex-col gap-1.5" data-testid="audio-tracks">
            {tracks.map((t) => { const active = t.id === (ms.track ?? activeTrack); return (
              <div key={t.id} className={cx('panel px-2 py-1.5 flex items-center gap-2 text-xs', active && 'border-selected')} data-testid={`audio-track-${t.id}`}>
                <button type="button" onClick={() => bgMusic.preview(t.id)} className="btn btn-ghost btn-icon-sm" aria-label={`Preview ${t.name}`} title="Preview 4 s"><Play size={13} /></button>
                <span className="flex-1 min-w-0"><span className="block font-medium truncate">{t.name}</span><span className="block text-2xs text-muted truncate">{t.hint}</span></span>
                {active ? <Badge tone="success" dot pulse={ms.playing}>{ms.playing ? 'playing' : 'selected'}</Badge> : <button type="button" onClick={() => { if (t.custom) { set('music.source', 'custom'); set('music.customId', t.id) } else { set('music.source', 'calm'); set('music.track', t.id) } if (ms.playing) bgMusic.play(t.id) }} className="btn btn-outline btn-sm" data-testid={`audio-use-${t.id}`}>Use</button>}
              </div>) })}
          </div>
          <div className="flex flex-col gap-3">
            <div className="card p-3 flex flex-col gap-2 text-xs">
              <div className="flex items-center gap-2"><span className="label">Player</span><Badge tone={ms.playing ? 'success' : 'neutral'} dot pulse={ms.playing}>{ms.playing ? 'playing' : ms.paused ? 'paused' : 'stopped'}</Badge>{(a.muted || deviceMuted) && <Badge tone="warning">muted</Badge>}{!ms.gestured && <Badge tone="info">waiting for first tap</Badge>}</div>
              <div className="flex items-center gap-1.5" data-testid="audio-transport">
                <button type="button" onClick={() => bgMusic.prev()} className="btn btn-outline btn-icon-sm" aria-label="Previous track" disabled={!a.music.enabled}><SkipBack size={13} /></button>
                <button type="button" onClick={() => { if (ms.playing) bgMusic.pause(); else bgMusic.resume() }} className="btn btn-primary btn-sm" disabled={!a.music.enabled || a.muted || deviceMuted} data-testid="audio-music-toggle">{ms.playing ? <Pause size={13} /> : <Play size={13} />} {ms.playing ? 'Pause' : ms.paused ? 'Resume' : 'Play'}</button>
                <button type="button" onClick={() => bgMusic.stop()} className="btn btn-outline btn-icon-sm" aria-label="Stop" disabled={!ms.playing && !ms.paused}><Square size={13} /></button>
                <button type="button" onClick={() => bgMusic.next()} className="btn btn-outline btn-icon-sm" aria-label="Next track" disabled={!a.music.enabled}><SkipForward size={13} /></button>
              </div>
              <div className="flex flex-wrap gap-3"><Toggle size="sm" checked={a.music.loop !== false} onChange={(v) => set('music.loop', v)} label="Loop" /><Toggle size="sm" checked={!!a.music.shuffle} onChange={(v) => set('music.shuffle', v)} label="Shuffle" /></div>
              <span className="text-muted">Music volume is independent of effects and notifications. Switch “Background music” on above; the player starts after the first tap on each device.</span>
            </div>
          </div>
        </div>
      </Section>
    </div>
  )
}
