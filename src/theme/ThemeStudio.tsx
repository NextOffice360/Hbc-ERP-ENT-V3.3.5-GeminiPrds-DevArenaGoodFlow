import { useMemo, useState, type ReactNode } from 'react'
import { AnimatePresence, m } from 'motion/react'
import { Contrast, Download, Layers, Lock, LockOpen, Monitor, Moon, MousePointerClick, Palette, Plus, RotateCcw, Ruler, Sparkles, SquareStack, Sun, Table2, Trash2, Type, Upload, Volume2, Shield } from 'lucide-react'
import { cx } from '@/lib/format'
import { contrast, grade, hexToTriplet, tripletToHex } from '@/lib/color'
import { useTheme } from './ThemeProvider'
import { useMotionPolicy } from './motion'
import { DEFAULT_TIMINGS, LANGS, MOTION_EVENTS, MOTION_TIMINGS, SHELLS, SHELL_IDS, UI_TOKEN_META, buildSkinFromRamps, paletteReport, rgbCss, type CustomSkin, type ThemePrefs, type UiTokens } from './tokens'
import { AppearancePreview, ControlsPreview, LayoutPreview, PalettePreview, PreviewFrame, ShapePreview, SurfacesPreview, TablePreview, TypePreview } from './StudioPreviews'
import { AudioStudio } from './AudioStudio'
import { Badge, Field, Input, NumberInput, Segmented, Select, Slider, Tabs, Toggle, useToastOptional } from '@/components/primitives'
import { Num } from '@/i18n'
import { usePoliciesOptional } from '@/services/policiesContext'
import { useErpOptional } from '@/services/ErpContext'

const RAMPS: { id: string; label: string; hex: string[] }[] = [
  { id: 'neutral-light', label: 'Neutral light greys', hex: ['#FFFFFF', '#F0F0F0', '#E0E0E0', '#D0D0D0', '#C0C0C0'] }, { id: 'grey', label: 'Grey', hex: ['#F5F5F5', '#E0E0E0', '#BDBDBD', '#9E9E9E', '#757575'] }, { id: 'blue-grey', label: 'Blue grey', hex: ['#CFD8DC', '#B0BEC5', '#90A4AE', '#78909C', '#607D8B'] },
  { id: 'yellow', label: 'Yellow', hex: ['#FFF9C4', '#FFF59D', '#FFF176', '#FFEE58', '#FDD835'] }, { id: 'pink', label: 'Pink', hex: ['#FCE4EC', '#F8BBD0', '#F48FB1', '#F06292', '#EC407A'] }, { id: 'pink-deep', label: 'Pink deep', hex: ['#F8BBD0', '#F48FB1', '#F06292', '#EC407A', '#D81B60'] },
  { id: 'cyan', label: 'Cyan', hex: ['#E0F7FA', '#B2EBF2', '#80DEEA', '#4DD0E1', '#26C6DA'] }, { id: 'cyan-deep', label: 'Cyan deep', hex: ['#B2EBF2', '#80DEEA', '#4DD0E1', '#26C6DA', '#00BCD4'] }, { id: 'light-blue', label: 'Light blue', hex: ['#E1F5FE', '#B3E5FC', '#81D4FA', '#4FC3F7', '#29B6F6'] }, { id: 'blue-deep', label: 'Blue deep', hex: ['#B3E5FC', '#81D4FA', '#4FC3F7', '#29B6F6', '#0288D1'] },
  { id: 'green', label: 'Green', hex: ['#A8D5BA', '#6BBF8A', '#4B9B6E', '#2E7D5C', '#1B5E3A'] }, { id: 'purple', label: 'Purple', hex: ['#E1BEE7', '#CE93D8', '#AB47BC', '#9C27B0', '#7B1FA2'] },
]

export type StudioSection = 'appearance' | 'colors' | 'typography' | 'shape' | 'surfaces' | 'controls' | 'layout' | 'tables' | 'motion' | 'audio' | 'manage'
type LegacySection = 'all' | 'skins' | 'tokens' | 'custom'
const SECTIONS: { id: StudioSection; label: string; icon: ReactNode; hint: string }[] = [
  { id: 'appearance', label: 'Appearance', icon: <Palette size={13} />, hint: 'Shell, skin, light / dark, language' },
  { id: 'colors', label: 'Colours', icon: <Contrast size={13} />, hint: 'Palette roles, contrast report, custom skins' },
  { id: 'typography', label: 'Typography', icon: <Type size={13} />, hint: 'Font, base size, smallest text, weight, scale' },
  { id: 'shape', label: 'Shape & borders', icon: <SquareStack size={13} />, hint: 'Radius, border width and strength, button shape, icons' },
  { id: 'surfaces', label: 'Surfaces & shadows', icon: <Layers size={13} />, hint: 'Elevation, shadow strength, cards, background, acrylic, scrollbars' },
  { id: 'controls', label: 'Controls & states', icon: <MousePointerClick size={13} />, hint: 'Buttons, inputs, focus, hover, selection, disabled' },
  { id: 'layout', label: 'Density & layout', icon: <Ruler size={13} />, hint: 'Density, spacing, sticky headers, phone breakpoint' },
  { id: 'tables', label: 'Tables', icon: <Table2 size={13} />, hint: 'Grid lines, header style, alignment preview' },
  { id: 'motion', label: 'Motion', icon: <Sparkles size={13} />, hint: 'Animation intensity, speed, activity edges' },
  { id: 'audio', label: 'Audio & sounds', icon: <Volume2 size={13} />, hint: 'Effects, libraries, custom sounds, music' },
  { id: 'manage', label: 'Defaults & locks', icon: <Shield size={13} />, hint: 'Owner defaults, locks, export / import, reset' },
]
const LEGACY: Record<LegacySection, StudioSection[]> = { all: SECTIONS.map((s) => s.id), skins: ['appearance'], tokens: ['typography', 'shape', 'surfaces', 'controls', 'layout', 'tables'], custom: ['colors'] }

/**
 * Theme Studio v3 · one section at a time, controls on the left, a live preview of exactly what that section changes on the right.
 * Everything from v2 is still here (shells, 17 skins + custom skins, mode, language, every UI token, motion, locks, defaults, export /
 * import) plus the v3 tokens (borders, shadows, focus, hover, selection, disabled, surfaces, spacing, tables, breakpoint) and Audio.
 */
export function ThemeStudio({ compact = false, section = 'all' }: { compact?: boolean; section?: LegacySection | StudioSection | 'appearance' }) {
  const t = useTheme()
  const { policy, setMotion, setMotionEvent, setTiming, edge, reduced, timingsMs } = useMotionPolicy()
  const pol = usePoliciesOptional()
  const erp = useErpOptional()
  const toast = useToastOptional()
  const isOwner = (erp?.session.role ?? 'owner') === 'owner'
  const locks = pol?.policies.theme?.locks ?? []
  // Power Panel → Shells & skins passes 'appearance': everything except Motion and Audio, which have their own Power Panel entries (nothing reachable before is hidden now).
  const visible: StudioSection[] = (LEGACY as Record<string, StudioSection[] | undefined>)[section] ?? (section === 'appearance' ? SECTIONS.map((s) => s.id).filter((id) => id !== 'motion' && id !== 'audio') : [section as StudioSection])
  const [active, setActive] = useState<StudioSection>(visible[0]!)
  const cur: StudioSection = visible.includes(active) ? active : visible[0]!
  const toggleLock = (path: string) => { if (!pol || !isOwner) return; const next = locks.includes(path) ? locks.filter((l) => l !== path) : [...locks, path]; void pol.set('theme.locks', next) }
  const LockBtn = ({ path }: { path: string }) => isOwner && pol ? <button type="button" onClick={() => toggleLock(path)} className={cx('btn btn-ghost btn-icon-sm', locks.includes(path) && 'text-warning')} title={locks.includes(path) ? 'Locked for staff — click to unlock' : 'Click to lock this setting for staff'} aria-label="Lock">{locks.includes(path) ? <Lock size={12} /> : <LockOpen size={12} />}</button> : locks.includes(path) ? <Lock size={12} className="text-warning" aria-label="Locked by Owner" /> : null
  const ui = t.prefs.ui
  const setUi = (k: keyof UiTokens, v: unknown) => t.setUi({ [k]: v } as Partial<UiTokens>)
  const exportTheme = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ prefs: t.prefs, customSkins: pol?.policies.theme?.customSkins ?? [] }, null, 2)], { type: 'application/json' })); a.download = 'haseeb-theme.json'; a.click() }
  const importTheme = async (f: File) => { try { const j = JSON.parse(await f.text()) as { prefs?: ThemePrefs; customSkins?: CustomSkin[] }; if (j.customSkins && pol) await pol.set('theme.customSkins', j.customSkins); if (j.prefs) t.setPrefs(j.prefs); toast?.({ kind: 'success', title: 'Theme imported' }) } catch { toast?.({ kind: 'error', title: 'Not a theme file' }) } }
  const skinsByGroup = useMemo(() => ({ classic: t.skins.filter((s) => s.group === 'classic'), palette: t.skins.filter((s) => s.group === 'palette'), custom: t.skins.filter((s) => s.group === 'custom') }), [t.skins])
  const pal = t.palette as unknown as Record<string, string>
  const report = useMemo(() => paletteReport(t.palette), [t.palette])

  /* ── controls per token (one helper keeps every row consistent: label · hint · lock · control) ── */
  const Row = ({ k, children, testId }: { k: keyof UiTokens; children: ReactNode; testId?: string }) => { const m = UI_TOKEN_META[k]; return <div className="flex flex-col gap-1.5 min-w-0 py-2 border-b border-line/50 last:border-0" data-testid={testId ?? `token-${k}`}><div className="flex items-start gap-2"><div className="min-w-0 flex-1"><div className="text-sm font-medium">{m.label}</div>{m.hint && <div className="text-xs text-muted">{m.hint}</div>}</div><LockBtn path={`ui.${k}`} /></div>{children}</div> }
  const Seg = ({ k }: { k: keyof UiTokens }) => <Segmented size="sm" value={String(ui[k])} onChange={(v) => setUi(k, isNaN(Number(v)) || v === '' ? v : (k === 'borderWidth' ? Number(v) : v))} options={UI_TOKEN_META[k].options!.map((o) => ({ value: o.value, label: o.label }))} className="flex-wrap" />
  const Num_ = ({ k, min, max, step = 1, suffix }: { k: keyof UiTokens; min: number; max: number; step?: number; suffix?: string }) => <Slider label="" value={Number(ui[k] ?? 0)} min={min} max={max} step={step} suffix={suffix ?? ''} onChange={(v) => setUi(k, v)} disabled={t.isLocked(`ui.${k}`)} />
  const Tog = ({ k }: { k: keyof UiTokens }) => <Toggle size="sm" checked={!!ui[k]} onChange={(v) => setUi(k, v)} disabled={t.isLocked(`ui.${k}`)} label={ui[k] ? 'On' : 'Off'} />

  const controls: Record<StudioSection, ReactNode> = {
    appearance: (
      <div className="flex flex-col gap-5">
        <section className="flex flex-col gap-2">
          <div className="flex items-center gap-2"><div className="label">Structural shell · ergonomics only</div><LockBtn path="shell" /></div>
          <div className={cx('grid gap-2', compact ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2')}>
            {SHELL_IDS.map((id) => { const s = SHELLS[id]; return (
              <button key={id} type="button" disabled={t.isLocked('shell')} onClick={() => t.setShell(id)} className={cx('card p-3 text-start transition-colors disabled:opacity-60 min-w-0', t.prefs.shell === id && 'border-selected ring-2 ring-selected/20')} data-testid={`shell-${id}`}>
                <div className="font-medium num">{s.name}</div><div className="text-xs text-muted">{s.description}</div>
                <div className="mt-1 flex gap-1 text-2xs text-muted num flex-wrap"><span>r {s.radius}px</span><span>· row {s.rowH}px</span><span>· tap {s.tap}px</span></div>
              </button>) })}
          </div>
        </section>
        <section className="flex flex-col gap-3">
          <div className="flex items-center gap-2 flex-wrap"><div className="label">Brandable skin · styling only</div><LockBtn path="skin" /><Badge tone="info">{t.skins.length} skins</Badge><span className="text-2xs text-muted">green dot = every contrast check passes in {t.resolvedMode} mode</span></div>
          {(['classic', 'palette', 'custom'] as const).map((g) => skinsByGroup[g].length > 0 && (
            <div key={g}>
              <div className="text-xs text-muted mb-1">{g === 'classic' ? 'Classic -HBC- skins' : g === 'palette' ? 'Premium skins from the Owner palettes' : 'Custom skins'}</div>
              <div className={cx('grid gap-2', compact ? 'grid-cols-2' : 'grid-cols-2 xl:grid-cols-3')}>
                {skinsByGroup[g].map((s) => { const p = t.resolvedMode === 'dark' ? s.dark : s.light; const fails = paletteReport(p).filter((r) => !r.pass).length; return (
                  <button key={s.id} type="button" disabled={t.isLocked('skin')} onClick={() => t.setSkin(s.id)} className={cx('card p-2 flex items-center gap-2 text-start disabled:opacity-60 min-w-0', t.prefs.skin === s.id && 'border-selected ring-2 ring-selected/20')} data-testid={`skin-${s.id}`} title={fails ? `${fails} contrast checks below target in ${t.resolvedMode} mode` : 'All contrast checks pass'}>
                    <span className="w-9 h-9 rounded-hbc shrink-0 grid grid-cols-2 overflow-hidden border border-line"><span style={{ background: rgbCss(p.bg) }} /><span style={{ background: rgbCss(p.primary) }} /><span style={{ background: rgbCss(p.surface) }} /><span style={{ background: rgbCss(p.accent) }} /></span>
                    <span className="min-w-0 flex-1"><span className="block text-xs num truncate">{s.name}</span><span className="block text-2xs text-muted truncate">{s.label}</span></span>
                    <span className={cx('w-2 h-2 rounded-full shrink-0', fails ? 'bg-warning' : 'bg-success')} />
                  </button>) })}
              </div>
            </div>
          ))}
        </section>
        <section className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2 min-w-0"><div className="flex items-center gap-2"><div className="label">Mode</div><LockBtn path="mode" /></div><Segmented value={t.prefs.mode} onChange={t.setMode} options={[{ value: 'light', label: <span className="inline-flex items-center gap-1"><Sun size={13} /> Light</span> }, { value: 'dark', label: <span className="inline-flex items-center gap-1"><Moon size={13} /> Dark</span> }, { value: 'system', label: <span className="inline-flex items-center gap-1"><Monitor size={13} /> System</span> }]} /></div>
          <div className="flex flex-col gap-2 min-w-0"><div className="label">Language mode · 4 modes</div><Segmented value={t.prefs.lang} onChange={t.setLang} options={LANGS.map((l) => ({ value: l.id, label: <span className={l.id === 'ur' ? 'ur' : ''}>{l.native}</span>, title: l.label }))} className="flex-wrap" /></div>
        </section>
      </div>
    ),
    colors: (
      <div className="flex flex-col gap-5">
        <section className="flex flex-col gap-2">
          <div className="flex items-center gap-2 flex-wrap"><div className="label">Contrast report · {t.activeSkin.label} · {t.resolvedMode}</div><Badge tone={report.every((r) => r.pass) ? 'success' : 'warning'}>{report.filter((r) => r.pass).length}/{report.length} pass</Badge><span className="text-2xs text-muted">WCAG 2.2 · text 4.5:1 · UI 3:1</span></div>
          <div className="grid sm:grid-cols-2 gap-x-4 text-xs">{report.map((r) => <div key={r.label} className="flex items-center justify-between py-1 border-b border-line/50"><span className="truncate">{r.label}</span><span className={cx('num font-medium ms-2', r.pass ? 'text-success' : 'text-warning')}>{r.ratio}:1 · {grade(r.ratio)}</span></div>)}</div>
        </section>
        {pol && <CustomSkinBuilder />}
      </div>
    ),
    typography: (<div className="flex flex-col"><Row k="font"><Seg k="font" /></Row><Row k="fontSize"><Num_ k="fontSize" min={12} max={16} step={0.5} suffix="px" /></Row><Row k="minText"><Num_ k="minText" min={10} max={14} step={0.5} suffix="px" /></Row><Row k="textWeight"><Seg k="textWeight" /></Row><Row k="typeScale"><Seg k="typeScale" /></Row></div>),
    shape: (<div className="flex flex-col"><Row k="radius"><Seg k="radius" /></Row><Row k="borderWidth"><Segmented size="sm" value={String(ui.borderWidth)} onChange={(v) => setUi('borderWidth', Number(v) as UiTokens['borderWidth'])} options={UI_TOKEN_META.borderWidth.options!.map((o) => ({ value: o.value, label: o.label }))} /></Row><Row k="borderTone"><Seg k="borderTone" /></Row><Row k="buttonShape"><Seg k="buttonShape" /></Row><Row k="iconSize"><Seg k="iconSize" /></Row></div>),
    surfaces: (<div className="flex flex-col"><Row k="elevation"><Seg k="elevation" /></Row><Row k="shadowStrength"><Num_ k="shadowStrength" min={0} max={100} step={5} suffix="%" /></Row><Row k="cardStyle"><Seg k="cardStyle" /></Row><Row k="surfaceTint"><Seg k="surfaceTint" /></Row><Row k="bgGradient"><Seg k="bgGradient" /></Row><Row k="acrylic"><Tog k="acrylic" /></Row><Row k="scrollbar"><Seg k="scrollbar" /></Row></div>),
    controls: (<div className="flex flex-col"><Row k="buttonWeight"><Seg k="buttonWeight" /></Row><Row k="inputStyle"><Seg k="inputStyle" /></Row><Row k="labelStyle"><Seg k="labelStyle" /></Row><Row k="focusStyle"><Seg k="focusStyle" /></Row><Row k="focusColor"><Seg k="focusColor" /></Row><Row k="focusRing"><Seg k="focusRing" /></Row><Row k="hoverStrength"><Num_ k="hoverStrength" min={0} max={100} step={5} suffix="%" /></Row><Row k="selectedTone"><Seg k="selectedTone" /></Row><Row k="disabledOpacity"><Num_ k="disabledOpacity" min={30} max={70} step={5} suffix="%" /></Row></div>),
    layout: (<div className="flex flex-col"><Row k="density"><Seg k="density" /></Row><Row k="spaceScale"><Seg k="spaceScale" /></Row><Row k="stickyHeaders"><Tog k="stickyHeaders" /></Row><Row k="mobileBreakpoint"><div className="flex items-center gap-2"><NumberInput value={ui.mobileBreakpoint ?? 767} onChange={(v) => setUi('mobileBreakpoint', Math.max(480, Math.min(1100, v)))} min={480} max={1100} step={1} className="!w-28" stepper="none" disabled={t.isLocked('ui.mobileBreakpoint')} data-testid="token-mobileBreakpoint-input" /><span className="text-xs text-muted">px · 767 = phones only · 1024 = tablets get the phone layout too</span></div></Row></div>),
    tables: (<div className="flex flex-col"><Row k="tableGrid"><Seg k="tableGrid" /></Row><Row k="tableHead"><Seg k="tableHead" /></Row><Row k="density" testId="token-density-tables"><Seg k="density" /></Row><Row k="stickyHeaders" testId="token-stickyHeaders-tables"><Tog k="stickyHeaders" /></Row><p className="text-xs text-muted pt-2">Per-table options (columns, wrap, auto-fit, grid override, cards per row, saved views) live in each table's ⋯ menu; these tokens set the defaults for every table.</p></div>),
    motion: (
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2"><div className="label">Glow & activity edges</div><span className={cx('chip bg-primary/10 text-primary', edge('syncing'))}><Sparkles size={11} /> live</span><LockBtn path="motion" /></div>
        <Slider label="Glow intensity" value={policy.intensity} suffix="%" onChange={(v) => setMotion({ intensity: v })} hint="Ring, halo and halo size all scale with this value. 0 % removes every glow and flash; 100 % is the strongest." />
        <div className={cx('grid gap-2', compact ? 'grid-cols-1' : 'sm:grid-cols-2')}>{MOTION_EVENTS.map((ev) => <Toggle key={ev.id} size="sm" checked={policy.events[ev.id] !== false} onChange={(on) => setMotionEvent(ev.id, on)} label={ev.label} />)}</div>
        <div className="flex items-center gap-2 pt-2"><div className="label">Transition timing</div><span className="text-2xs text-muted">milliseconds at 100 % speed · the speed slider multiplies all of them</span></div>
        <Slider label="Speed" value={policy.speed} min={20} max={300} suffix="%" onChange={(v) => setMotion({ speed: v })} hint="100 % = the configured milliseconds; 200 % = half the time; 20 % = five times slower (useful for recording demos)." />
        <div className={cx('grid gap-3', compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2')} data-testid="motion-timings">
          {MOTION_TIMINGS.map((tm) => (
            <div key={tm.id} className="panel p-2.5 flex items-center justify-between gap-3 text-xs bg-surface-2/40 border border-line/60 rounded-hbc-sm" data-testid={`timing-${tm.id}`}>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-ink whitespace-nowrap leading-snug">{tm.label}</div>
                <div className="text-2xs text-muted truncate leading-normal mt-0.5">{tm.hint}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <NumberInput value={policy.timings?.[tm.id] ?? tm.def} min={0} max={2000} step={10} onChange={(v) => setTiming(tm.id, v)} className="!w-20 text-xs font-mono" stepper="none" aria-label={`${tm.label} ms`} />
                <span className="text-muted w-16 text-end num font-medium text-2xs whitespace-nowrap" data-testid={`timing-${tm.id}-effective`}>→ {timingsMs[tm.id]} ms</span>
              </div>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-2 flex-wrap"><button type="button" onClick={() => setMotion({ timings: { ...DEFAULT_TIMINGS } })} className="btn btn-ghost btn-sm text-muted"><RotateCcw size={12} /> Reset timings</button><Toggle size="sm" checked={policy.respectReducedMotion} onChange={(on) => setMotion({ respectReducedMotion: on })} label="Honour the device's prefers-reduced-motion setting" />{reduced && <Badge tone="info">reduced motion active on this device</Badge>}</div>
      </div>
    ),
    audio: <AudioStudio compact={compact} />,
    manage: (
      <div className="flex flex-col gap-4 text-sm">
        <div className="card p-3 flex flex-col gap-2"><div className="font-medium">This device</div><p className="text-xs text-muted">Tokens are device preferences, saved instantly and mirrored for first paint. Reset returns to the Owner default (or the factory theme).</p><div className="flex gap-2 flex-wrap"><button type="button" onClick={t.reset} className="btn btn-outline btn-sm"><RotateCcw size={13} /> Reset to defaults</button><button type="button" onClick={exportTheme} className="btn btn-outline btn-sm"><Download size={13} /> Export theme</button><label className="btn btn-outline btn-sm cursor-pointer"><Upload size={13} /> Import theme<input type="file" accept=".json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void importTheme(f) }} /></label></div></div>
        {isOwner && pol && <div className="card p-3 flex flex-col gap-2"><div className="font-medium">Owner governance</div><p className="text-xs text-muted">Save the current theme as the default for new devices and resets. Lock any setting (🔒 next to it) so staff cannot change it; locked settings still follow the Owner default.</p><div className="flex gap-2 flex-wrap items-center"><button type="button" onClick={async () => { await pol.set('theme.defaults', t.prefs); toast?.({ kind: 'success', title: 'Saved as Owner default', detail: 'New devices and resets start from this theme' }) }} className="btn btn-primary btn-sm" data-testid="save-owner-default"><Palette size={13} /> Save as Owner default</button>{locks.length > 0 ? <Badge tone="warning"><Lock size={10} /> {locks.length} locked</Badge> : <Badge>nothing locked</Badge>}</div>{locks.length > 0 && <div className="flex flex-wrap gap-1">{locks.map((l) => <button key={l} type="button" onClick={() => toggleLock(l)} className="chip bg-warning/15 text-warning" title="Click to unlock"><Lock size={10} /> {l}</button>)}</div>}</div>}
      </div>
    ),
  }
  const previews: Record<StudioSection, ReactNode> = {
    appearance: <PreviewFrame title="Workspace in this skin" hint={`${t.activeSkin.label} · ${SHELLS[t.prefs.shell].label}`}><AppearancePreview skinName={t.activeSkin.label} shellName={SHELLS[t.prefs.shell].label} mode={t.resolvedMode} /></PreviewFrame>,
    colors: <PreviewFrame title="Palette roles" hint="each swatch shows its text partner"><PalettePreview pal={pal} /></PreviewFrame>,
    typography: <PreviewFrame title="Type specimen" hint={`body ${ui.fontSize}px · floor ${ui.minText ?? 11.5}px`}><TypePreview /></PreviewFrame>,
    shape: <PreviewFrame title="Corners, borders, button shape"><ShapePreview /></PreviewFrame>,
    surfaces: <PreviewFrame title="Layered surfaces" hint={`${ui.elevation} · ${ui.shadowStrength ?? 60}% shadow`}><SurfacesPreview /></PreviewFrame>,
    controls: <PreviewFrame title="Every control state" hint="hover / focus simulated with the same tokens"><ControlsPreview /></PreviewFrame>,
    layout: <PreviewFrame title="Blocks, sticky header, spacing" hint={`${ui.density} · ${ui.spaceScale ?? 'normal'}`}><LayoutPreview /></PreviewFrame>,
    tables: <PreviewFrame title="Data grid" hint={`${ui.tableGrid} · ${ui.tableHead ?? 'muted'} head`}><TablePreview /></PreviewFrame>,
    motion: <PreviewFrame title="Glow and transitions" hint={`${policy.intensity} % · speed ${policy.speed} %`}><div className="grid grid-cols-2 gap-2 text-xs">{(['newOrder', 'stockout', 'approval', 'syncing'] as const).map((e) => <div key={e} className={cx('card p-3', edge(e))}>{e}</div>)}</div><MotionDemo /></PreviewFrame>,
    audio: <PreviewFrame title="How sounds are used" hint="policy-driven"><ul className="text-xs text-muted flex flex-col gap-1 list-disc ps-4"><li>Toasts play success / error / warning / info when the notifications policy allows them.</li><li>Scanner beeps on every captured code (scan / scan unknown).</li><li>Counter POS plays the sale chime when payment completes.</li><li>Touch keypad keys tick; destructive confirms tap.</li><li>Device mute silences everything here without changing the Owner policy.</li></ul></PreviewFrame>,
    manage: <PreviewFrame title="Current theme" hint="what will be saved"><div className="text-xs grid grid-cols-2 gap-x-3 gap-y-1"><span className="text-muted">Skin</span><span className="num truncate">{t.prefs.skin}</span><span className="text-muted">Shell</span><span className="num">{t.prefs.shell}</span><span className="text-muted">Mode</span><span>{t.prefs.mode}</span><span className="text-muted">Language</span><span>{t.prefs.lang}</span><span className="text-muted">Base size</span><Num>{ui.fontSize}px</Num><span className="text-muted">Density</span><span>{ui.density}</span><span className="text-muted">Locks</span><Num>{locks.length}</Num></div></PreviewFrame>,
  }
  const sec = SECTIONS.find((s) => s.id === cur)!
  return (
    <div className="flex flex-col gap-4 text-sm min-w-0" data-testid="theme-studio" data-section={cur}>
      {visible.length > 1 && <Tabs size="sm" active={cur} onChange={(id) => setActive(id as StudioSection)} tabs={SECTIONS.filter((s) => visible.includes(s.id)).map((s) => ({ id: s.id, label: s.label, icon: s.icon }))} className="-mx-1 px-1" />}
      <div className="flex items-start gap-2 flex-wrap"><div className="min-w-0 flex-1"><div className="font-semibold">{sec.label}</div><div className="text-xs text-muted">{sec.hint}</div></div><span className="text-2xs text-muted">Changes apply instantly to this device{isOwner ? ' · Owner can save them as the default' : ''}</span></div>
      <div className={cx('grid gap-4 min-w-0 items-start', compact ? 'grid-cols-1' : 'grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px]')}>
        <div className="min-w-0">{controls[cur]}</div>
        <div className={cx('min-w-0', !compact && 'lg:sticky lg:top-0')}>{previews[cur]}</div>
      </div>
    </div>
  )
}


/** Replays a drawer, a modal and a menu with the configured timings so the effect of the speed slider is visible, with the real durations printed. */
function MotionDemo() {
  const { durations, timingsMs } = useMotionPolicy()
  const [run, setRun] = useState(0)
  const [show, setShow] = useState(true)
  const [hid, setHid] = useState({ drawer: false, modal: false, menu: false })
  const replay = () => { setShow(false); setHid({ drawer: false, modal: false, menu: false }); window.setTimeout(() => { setRun((n) => n + 1); setShow(true) }, 60) }
  return (
    <div className="flex flex-col gap-2 text-xs" data-testid="motion-demo">
      <div className="flex items-center gap-2"><button type="button" onClick={replay} className="btn btn-outline btn-sm" data-testid="motion-replay">Replay transitions</button><span className="text-muted">drawer {timingsMs.drawer} ms · modal {timingsMs.modal} ms · menu {timingsMs.menu} ms · collapse {timingsMs.collapse} ms</span></div>
      <div className="relative h-24 rounded-hbc border border-line bg-bg overflow-hidden">
        <AnimatePresence>{show && !hid.drawer && <m.div key={'d' + run} initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 60, opacity: 0 }} transition={{ duration: durations.drawer }} className="absolute inset-y-2 right-2 w-24 card p-2 flex items-start justify-between gap-1" data-testid="demo-drawer" role="button" tabIndex={0} title="Click or press Esc to close (replay brings it back)" onClick={() => setHid((h) => ({ ...h, drawer: true }))} onKeyDown={(e) => { if (e.key === 'Escape' || e.key === 'Enter') setHid((h) => ({ ...h, drawer: true })) }}>drawer<span aria-label="Close" className="text-muted">×</span></m.div>}</AnimatePresence>
        <AnimatePresence>{show && !hid.modal && <m.div key={'m' + run} initial={{ opacity: 0, y: 16, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16 }} transition={{ duration: durations.modal }} className="absolute left-2 top-2 w-28 card p-2 flex items-start justify-between gap-1" data-testid="demo-modal" role="button" tabIndex={0} title="Click or press Esc to close (replay brings it back)" onClick={() => setHid((h) => ({ ...h, modal: true }))} onKeyDown={(e) => { if (e.key === 'Escape' || e.key === 'Enter') setHid((h) => ({ ...h, modal: true })) }}>modal<span aria-label="Close" className="text-muted">×</span></m.div>}</AnimatePresence>
        <AnimatePresence>{show && !hid.menu && <m.div key={'n' + run} initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: durations.menu }} className="absolute left-2 bottom-2 flyout px-2 py-1 cursor-pointer" data-testid="demo-menu" role="button" tabIndex={0} title="Click to close (replay brings it back)" onClick={() => setHid((h) => ({ ...h, menu: true }))}>menu item</m.div>}</AnimatePresence>
        {(hid.drawer || hid.modal || hid.menu) && <span className="absolute bottom-2 right-2 text-2xs text-muted">closed · Replay brings them back</span>}
      </div>
    </div>
  )
}

/** Build a skin from two five-step ramps (Owner palettes or any hex values) with a live contrast report. */
export function CustomSkinBuilder() {
  const pol = usePoliciesOptional()!
  const t = useTheme()
  const toast = useToastOptional()
  const [name, setName] = useState('My skin')
  const [neutral, setNeutral] = useState(RAMPS[0]!.id)
  const [accent, setAccent] = useState(RAMPS[9]!.id)
  const [customNeutral, setCustomNeutral] = useState('')
  const [customAccent, setCustomAccent] = useState('')
  const parse = (s: string) => s.split(/[\s,]+/).map((x) => x.trim()).filter((x) => /^#?[0-9a-f]{6}$/i.test(x)).map((x) => (x.startsWith('#') ? x : '#' + x))
  const n = customNeutral ? parse(customNeutral) : RAMPS.find((r) => r.id === neutral)!.hex
  const a = customAccent ? parse(customAccent) : RAMPS.find((r) => r.id === accent)!.hex
  const valid = n.length === 5 && a.length === 5
  const built = useMemo(() => (valid ? buildSkinFromRamps(n, a) : null), [valid, n, a])
  const report = built ? paletteReport(t.resolvedMode === 'dark' ? built.dark : built.light) : []
  const skins = (pol.policies.theme?.customSkins ?? []) as unknown as CustomSkin[]
  const save = async () => { if (!built) return; const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `skin-${Date.now().toString(36)}`; const skin: CustomSkin = { id, name, swatch: tripletToHex(built.light.primary), light: built.light, dark: built.dark, source: { neutral: n, accent: a } }; await pol.set('theme.customSkins', [...skins.filter((s) => s.id !== id), skin]); t.setSkin(`custom:${id}`); toast?.({ kind: 'success', title: `Skin "${name}" saved`, detail: 'Available to every device from the Power Panel policies' }) }
  return (
    <section className="flex flex-col gap-3 min-w-0" data-testid="skin-builder">
      <div className="flex items-center gap-2"><div className="label">Custom skin builder · from the Owner's palettes</div><Badge tone="info">{skins.length} custom</Badge></div>
      <div className="grid gap-3 md:grid-cols-2 min-w-0">
        <div className="flex flex-col gap-2 min-w-0">
          <Field label="Skin name"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Neutral ramp (surfaces & text)"><Select value={neutral} onChange={(e) => { setNeutral(e.target.value); setCustomNeutral('') }} options={RAMPS.map((r) => ({ value: r.id, label: r.label }))} /></Field>
          <Field label="…or 5 hex values" hint="light → dark, e.g. #FFFFFF #F0F0F0 #E0E0E0 #D0D0D0 #C0C0C0"><Input value={customNeutral} onChange={(e) => setCustomNeutral(e.target.value)} className="num" placeholder="#FFFFFF #F0F0F0 …" /></Field>
          <Field label="Accent ramp (primary & highlights)"><Select value={accent} onChange={(e) => { setAccent(e.target.value); setCustomAccent('') }} options={RAMPS.map((r) => ({ value: r.id, label: r.label }))} /></Field>
          <Field label="…or 5 hex values"><Input value={customAccent} onChange={(e) => setCustomAccent(e.target.value)} className="num" placeholder="#B3E5FC #81D4FA …" /></Field>
          <div className="flex gap-1">{n.map((h) => <span key={h} className="flex-1 h-5 rounded" style={{ background: h }} title={h} />)}</div>
          <div className="flex gap-1">{a.map((h) => <span key={h} className="flex-1 h-5 rounded" style={{ background: h }} title={h} />)}</div>
        </div>
        <div className="card p-3 flex flex-col gap-2 text-xs min-w-0">
          {built ? <>
            <div className="grid grid-cols-2 gap-2">{(['light', 'dark'] as const).map((m) => { const p = built[m]; return <div key={m} className="rounded-hbc p-2 border min-w-0" style={{ background: rgbCss(p.bg), borderColor: rgbCss(p.border) }}><div className="rounded p-2 mb-1" style={{ background: rgbCss(p.surface), color: rgbCss(p.text) }}><div className="font-medium">{m} · Aa Bb <span className="num">1234</span></div><div style={{ color: rgbCss(p.muted) }}>muted text</div><span className="inline-block mt-1 px-2 py-0.5 rounded" style={{ background: rgbCss(p.primary), color: rgbCss(p.onPrimary) }}>Primary</span></div><div className="flex gap-1">{[p.primary, p.accent, p.success, p.warning, p.danger].map((c, i) => <span key={i} className="flex-1 h-3 rounded-sm" style={{ background: rgbCss(c) }} />)}</div></div> })}</div>
            <div className="flex flex-col gap-0.5">{report.map((r) => <div key={r.label} className="flex items-center justify-between"><span className="truncate">{r.label}</span><span className={cx('num font-medium', r.pass ? 'text-success' : 'text-warning')}>{r.ratio}:1 · {grade(r.ratio)}</span></div>)}</div>
          </> : <span className="text-muted">Enter two valid 5-step ramps.</span>}
          <div className="flex gap-2 mt-1"><button type="button" onClick={save} disabled={!built} className="btn btn-primary btn-sm" data-testid="skin-save"><Plus size={13} /> Save skin</button></div>
        </div>
      </div>
      {skins.length > 0 && <div className="flex flex-wrap gap-2">{skins.map((s) => <span key={s.id} className="chip bg-surface-2 border border-line"><span className="w-3 h-3 rounded-full" style={{ background: s.swatch }} />{s.name}<button type="button" onClick={async () => { await pol.set('theme.customSkins', skins.filter((x) => x.id !== s.id)); if (t.prefs.skin === `custom:${s.id}`) t.setSkin('core-slate') }} className="text-muted hover:text-danger" aria-label={`Delete ${s.name}`}><Trash2 size={11} /></button></span>)}</div>}
      <p className="text-xs text-muted">Text, muted and primary colours are pushed darker / lighter until they reach WCAG AA (4.5:1) against the generated surfaces; the report shows the current mode. Hex: {valid ? `${tripletToHex(hexToTriplet(n[4]!))} / ${tripletToHex(hexToTriplet(a[4]!))}` : '—'} · reference {contrast('0 0 0', '255 255 255').toFixed(0)}:1.</p>
    </section>
  )
}
