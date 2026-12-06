import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Camera, CameraOff, Flashlight, Image as ImageIcon, Link2, PackagePlus, Plus, ScanLine, SwitchCamera, Trash2, Wand2 } from 'lucide-react'
import { cx } from '@/lib/format'
import { Num, useT } from '@/i18n'
import { useErpOptional, usePref } from '@/services/ErpContext'
import { usePoliciesOptional } from '@/services/policiesContext'
import { sfx } from '@/lib/sound'
import { ActionButton } from './ActionButton'
import { Badge, NumberInput } from './atoms'
import { SearchableMultiSelect, type SelectOption } from './SearchableMultiSelect'
import { Tooltip } from './Tooltip'
import { useToastOptional } from './Toast'

export interface ScanItem { id: string; code: string; label: string; sub?: string }
export type StockStatus = 'in' | 'low' | 'out' | 'inactive' | 'unknown'
export interface StagedRow { item: ScanItem | null; code: string; qty: number; scans: number; status: StockStatus; stock?: number; totalStock?: number; suggestions?: { sku: string; name: string; reason: string }[]; logId?: string }
export interface DedicatedBulkScannerProps {
  /** Persists the Show/Hide toggle per screen area ("pos", "grn", "inventory"…). */
  area: string
  /** Adapter-backed lookup — resolves a scanned/typed code to an item (or null when unknown). */
  resolve: (code: string) => Promise<ScanItem | null>
  onAdd: (rows: { item: ScanItem; qty: number }[]) => void | Promise<void>
  /** Optional async loader for the manual search / multi-select fallback. */
  loadOptions?: (q: string) => Promise<SelectOption[]>
  /** Unknown-code actions: create a product with the barcode pre-filled (caller opens its form). */
  onCreate?: (code: string, logId?: string) => void
  title?: string; compact?: boolean; beep?: boolean; renderExtra?: (row: StagedRow) => ReactNode
}
type Html5QrcodeT = import('html5-qrcode').Html5Qrcode

/** Show/Hide toggle that pairs with <DedicatedBulkScanner area=…/>. */
export function BulkScannerToggle({ area, className }: { area: string; className?: string }) {
  const [on, setOn] = usePref<boolean>(`scanner:${area}`, false)
  const t = useT()
  return <button type="button" onClick={() => setOn((v) => !v)} className={cx('btn btn-sm', on ? 'btn-primary' : 'btn-outline', className)} title="Continuous bulk camera / gun scanner" aria-pressed={on} data-testid={`scanner-toggle-${area}`}><ScanLine size={14} /> {t('a.scan')}{on ? ' · On' : ''}</button>
}

const STATUS_BADGE: Record<StockStatus, { tone: 'success' | 'warning' | 'danger' | 'neutral' | 'info'; label: string }> = { in: { tone: 'success', label: 'in stock' }, low: { tone: 'warning', label: 'low' }, out: { tone: 'danger', label: 'out of stock' }, inactive: { tone: 'neutral', label: 'inactive' }, unknown: { tone: 'danger', label: 'unknown code' } }

/**
 * Continuous bulk scanner v2 (RAW-10 §5): camera (html5-qrcode, lazy) + gun/keyboard wedge → staging grid.
 * Every code is captured: duplicates increment qty, "3*CODE" sets qty, rows carry stock status (in / low / out) with one-click restock,
 * unknown codes are logged for demand tracking and offer Create product · Add to demand · Match (fuzzy suggestions) · Dismiss.
 */
export function DedicatedBulkScanner({ area, resolve, onAdd, loadOptions, onCreate, title = 'Bulk Scan Staging', compact, beep, renderExtra }: DedicatedBulkScannerProps) {
  const [visible] = usePref<boolean>(`scanner:${area}`, false)
  const t = useT()
  const erp = useErpOptional()
  const pol = usePoliciesOptional()?.policies
  const toast = useToastOptional()
  const [staged, setStaged] = useState<StagedRow[]>([])
  const [manual, setManual] = useState('')
  const [camOn, setCamOn] = useState(false)
  const [starting, setStarting] = useState(false)
  const [camErr, setCamErr] = useState('')
  const [facing, setFacing] = useState<'environment' | 'user'>('environment')
  const [torch, setTorch] = useState(false)
  const [last, setLast] = useState<{ code: string; ok: boolean } | null>(null)
  const [matchFor, setMatchFor] = useState<string | null>(null)
  const [elId] = useState(() => `scan-${area}-${Math.random().toString(36).slice(2, 7)}`)
  const scannerRef = useRef<Html5QrcodeT | null>(null)
  const lastCode = useRef<{ code: string; ts: number }>({ code: '', ts: 0 })
  const manualRef = useRef<HTMLInputElement>(null)
  const doBeep = beep ?? pol?.scan.beep ?? true

  const stage = async (raw: string) => {
    const typed = raw.trim(); if (!typed) return
    // smart resolve through the core (qty prefix, stock status, suggestions); falls back to the caller's resolver
    const smart = erp ? await erp.commands.scan.resolve(typed).catch(() => null) : null
    const code = smart?.code ?? typed
    const qty = smart?.qty ?? 1
    const item = (await resolve(code)) ?? (smart?.product ? { id: smart.product.sku, code, label: smart.product.name, sub: smart.product.sku } : null)
    if (!item) {
      if (doBeep) sfx.play('error', 0.5); setLast({ code, ok: false })
      let logId: string | undefined
      if (erp && pol?.scan.logUnknown !== false) { try { logId = (await erp.commands.scan.logUnknown(code, area)).id } catch { /* ignore */ } }
      const suggestions = smart?.suggestions.map((s) => ({ sku: s.product.sku, name: s.product.name, reason: s.reason })) ?? []
      setStaged((s) => { const i = s.findIndex((r) => r.code === code && !r.item); if (i >= 0) { const n = [...s]; n[i] = { ...n[i]!, scans: n[i]!.scans + 1, qty: n[i]!.qty + qty }; return n } return [{ item: null, code, qty, scans: 1, status: 'unknown', suggestions, logId }, ...s] })
      return
    }
    if (doBeep) sfx.play('scan', 0.5); setLast({ code: item.code, ok: true })
    const status: StockStatus = smart?.status ?? 'in'
    setStaged((s) => { const i = s.findIndex((r) => r.item?.id === item.id); if (i >= 0 && (pol?.scan.autoIncrement ?? true)) { const n = [...s]; n[i] = { ...n[i]!, qty: n[i]!.qty + qty, scans: n[i]!.scans + 1 }; return n } return [{ item, code, qty, scans: 1, status, stock: smart?.stock, totalStock: smart?.totalStock }, ...s] })
    if (status === 'out' || status === 'low') toast({ kind: status === 'out' ? 'warning' : 'info', title: `${item.label.split(' ').slice(0, 4).join(' ')} · ${status === 'out' ? 'out of stock' : `only ${smart?.stock ?? 0} left`}`, detail: 'Use Restock on the staged row to raise a demand note or PO draft' })
  }
  const onDecoded = (text: string) => { const now = Date.now(); if (text === lastCode.current.code && now - lastCode.current.ts < 1500) return; lastCode.current = { code: text, ts: now }; void stage(text) }

  const stopCam = async () => { const s = scannerRef.current; scannerRef.current = null; setCamOn(false); setTorch(false); if (s) { try { await s.stop() } catch { /* already stopped */ } try { s.clear() } catch { /* ignore */ } } }
  const startCam = async (face = facing) => {
    setCamErr(''); setStarting(true)
    try {
      const { Html5Qrcode, Html5QrcodeSupportedFormats: F } = await import('html5-qrcode')
      await stopCam()
      const s = new Html5Qrcode(elId, { formatsToSupport: [F.EAN_13, F.EAN_8, F.CODE_128, F.CODE_39, F.QR_CODE, F.UPC_A, F.UPC_E, F.ITF, F.DATA_MATRIX], verbose: false })
      scannerRef.current = s
      await s.start({ facingMode: face }, { fps: 10, qrbox: (w, h) => ({ width: Math.min(320, Math.floor(w * 0.85)), height: Math.min(170, Math.floor(h * 0.5)) }), aspectRatio: 1.7778 }, onDecoded, () => undefined)
      setCamOn(true)
    } catch (e) { setCamErr(e instanceof Error ? e.message : String(e)); await stopCam() }
    finally { setStarting(false) }
  }
  useEffect(() => () => { void stopCam() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!visible) void stopCam() }, [visible])
  const toggleTorch = async () => { const s = scannerRef.current; if (!s) return; try { await s.applyVideoConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] } as MediaTrackConstraints); setTorch(!torch) } catch { setCamErr('Torch is not supported by this camera') } }
  const switchCam = async () => { const f = facing === 'environment' ? 'user' : 'environment'; setFacing(f); if (camOn) await startCam(f) }
  const fromImage = async (file: File) => {
    try {
      const { Html5Qrcode } = await import('html5-qrcode')
      const wasOn = camOn; if (wasOn) await stopCam()
      const s = new Html5Qrcode(elId, { verbose: false })
      try { const r = await s.scanFileV2(file, false); onDecoded(r.decodedText) } catch { if (doBeep) sfx.play('error', 0.5); setLast({ code: file.name, ok: false }) } finally { s.clear() }
      if (wasOn) await startCam()
    } catch (e) { setCamErr(e instanceof Error ? e.message : String(e)) }
  }
  const remove = (r: StagedRow) => setStaged((st) => st.filter((x) => x !== r))
  const demandFor = async (r: StagedRow) => { if (!erp) return; const d = await erp.commands.purchasing.quickDemand(r.item ? { sku: r.item.id, qty: r.qty } : { code: r.code, qty: r.qty }); if (r.logId) await erp.commands.scan.resolveLog(r.logId, 'demand'); toast({ kind: 'success', title: `Demand note ${d.id}`, detail: r.item ? `${r.qty} × ${r.item.label}` : `${r.qty} × unknown code ${r.code}` }); if (!r.item) remove(r) }
  const restock = async (r: StagedRow) => { if (!erp || !r.item) return; try { const po = await erp.commands.purchasing.draftPOFor([{ sku: r.item.id, qty: Math.max(r.qty, 1) }]); toast({ kind: 'success', title: `PO draft ${po.id}`, detail: `${r.item.label}` }) } catch (e) { toast({ kind: 'error', title: 'Could not draft a PO', detail: e instanceof Error ? e.message : String(e) }) } }
  const attach = async (r: StagedRow, sku: string) => { if (!erp) return; await erp.commands.scan.attach(r.code, sku, r.logId); const item = await resolve(r.code); setMatchFor(null); if (item) setStaged((st) => st.map((x) => (x === r ? { ...x, item, status: 'in', suggestions: undefined } : x))); toast({ kind: 'success', title: 'Barcode attached', detail: `${r.code} → ${sku}` }) }

  if (!visible) return null
  const ready = staged.filter((r) => r.item && r.status !== 'inactive')
  const unknown = staged.filter((r) => !r.item)
  const addAll = async () => { await onAdd(ready.map((r) => ({ item: r.item!, qty: r.qty }))); setStaged((s) => s.filter((r) => !r.item)) }
  return (
    <div className={cx('card p-3 flex flex-col gap-3', camOn && 'edge-live')} data-testid={`scanner-${area}`}>
      <div className="flex items-center gap-2 flex-wrap">
        <ScanLine size={16} className="text-primary" /><span className="font-semibold text-sm">{title}</span>
        {last && <Badge tone={last.ok ? 'success' : 'danger'} dot data-testid="scan-last">{last.ok ? 'Scanned' : 'Unknown code'} <Num>{last.code}</Num></Badge>}
        {unknown.length > 0 && <Badge tone="warning"><Num>{unknown.length}</Num> unknown · logged for demand</Badge>}
        <span className="flex-1" />
        <button type="button" onClick={() => (camOn ? void stopCam() : void startCam())} disabled={starting} className={cx('btn btn-sm', camOn ? 'btn-danger' : 'btn-primary')}>{camOn ? <CameraOff size={14} /> : <Camera size={14} />} {starting ? 'Starting…' : camOn ? 'Stop camera' : 'Start camera'}</button>
        <Tooltip content="Switch camera"><button type="button" onClick={() => void switchCam()} className="btn btn-outline btn-sm" aria-label="Switch camera"><SwitchCamera size={14} /></button></Tooltip>
        <Tooltip content="Torch"><button type="button" onClick={() => void toggleTorch()} disabled={!camOn} className={cx('btn btn-outline btn-sm', torch && '!bg-warning/20')} aria-label="Torch"><Flashlight size={14} /></button></Tooltip>
        <Tooltip content="Take a photo / choose an image"><label className="btn btn-outline btn-sm cursor-pointer" aria-label="Scan from image"><ImageIcon size={14} /><input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void fromImage(f); e.currentTarget.value = '' }} /></label></Tooltip>
      </div>
      {camErr && <Badge tone="warning">{camErr}</Badge>}
      <div className={cx('grid gap-3', compact ? 'grid-cols-1' : 'md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]')}>
        <div className="flex flex-col gap-2">
          <div id={elId} className={cx('rounded-hbc overflow-hidden bg-black/80 [&_video]:w-full [&_video]:object-cover', camOn || starting ? 'min-h-[180px]' : 'hidden')} />
          <div className="flex gap-2">
            <input ref={manualRef} value={manual} onChange={(e) => setManual(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && manual.trim()) { void stage(manual); setManual('') } }} placeholder={pol?.scan.qtyPrefix === false ? 'Barcode gun / type code + Enter' : 'Gun / type code · 3*CODE for qty · Enter'} className="input flex-1 num" autoFocus data-testid={`scan-input-${area}`} />
            <button type="button" onClick={() => { if (manual.trim()) { void stage(manual); setManual('') } }} className="btn btn-outline" aria-label="Stage code"><Plus size={14} /></button>
          </div>
          {loadOptions && <SearchableMultiSelect loadOptions={loadOptions} values={[]} onChange={(v) => v.forEach((code) => void stage(code))} placeholder="Manual search / multi-select fallback…" />}
        </div>
        <div className="flex flex-col min-h-0">
          <div className="flex items-center justify-between text-xs text-muted mb-1"><span>Staging grid · <Num>{staged.length}</Num> rows · <Num>{ready.reduce((a, s) => a + s.qty, 0)}</Num> qty</span>{staged.length > 0 && <button type="button" onClick={() => setStaged([])} className="hover:text-danger">Clear</button>}</div>
          <div className="border border-line rounded-hbc overflow-auto max-h-64 bg-surface-2/40" data-testid={`scan-grid-${area}`}>
            {staged.length === 0 && <div className="p-4 text-center text-xs text-muted">Scan continuously — every code lands here. Duplicates increment qty; “3*CODE” sets it; unknown codes are logged and can become products or demand.</div>}
            {staged.map((r) => { const sb = STATUS_BADGE[r.status]; return (
              <div key={(r.item?.id ?? '') + r.code} className={cx('px-2 py-1.5 border-b border-line/60 text-sm hr-parent flex flex-col gap-1', !r.item && 'bg-danger/5', r.status === 'out' && 'bg-warning/5')} data-testid="scan-row" data-status={r.status}>
                <div className="flex items-center gap-2">
                  <span className="flex-1 min-w-0">{r.item ? <><span className="block truncate">{r.item.label}</span><span className="text-xs text-muted num flex items-center gap-1.5 flex-wrap">{r.item.sub ?? r.item.code}{r.scans > 1 && <Badge tone="info" className="!text-2xs">×{r.scans} scans</Badge>}<Badge tone={sb.tone} className="!text-2xs">{sb.label}{r.stock !== undefined && r.status !== 'unknown' ? ` · ${r.stock}${r.totalStock !== undefined && r.totalStock !== r.stock ? `/${r.totalStock}` : ''}` : ''}</Badge></span></> : <><span className="block truncate text-danger">Unknown code</span><Num className="text-xs text-muted">{r.code}{r.scans > 1 ? ` · ×${r.scans}` : ''}</Num></>}</span>
                  <NumberInput value={r.qty} min={1} onChange={(v) => setStaged((st) => st.map((x) => (x === r ? { ...x, qty: Math.max(1, v) } : x)))} className="w-16 !min-h-[28px]" stepper="none" />
                  {renderExtra?.(r)}
                  {r.item && (r.status === 'out' || r.status === 'low') && erp && <Tooltip content="Draft a purchase order for this item"><button type="button" onClick={() => void restock(r)} className="btn btn-outline btn-sm" data-testid="scan-restock"><PackagePlus size={13} /> Restock</button></Tooltip>}
                  <button type="button" onClick={() => remove(r)} className="btn btn-ghost btn-icon-sm hr text-muted hover:text-danger" aria-label="Remove row"><Trash2 size={13} /></button>
                </div>
                {!r.item && <div className="flex items-center gap-1 flex-wrap text-xs" data-testid="scan-unknown-actions">
                  {onCreate && <button type="button" onClick={() => onCreate(r.code, r.logId)} className="btn btn-primary btn-sm" data-testid="scan-create"><Plus size={13} /> Create product</button>}
                  {erp && <button type="button" onClick={() => void demandFor(r)} className="btn btn-outline btn-sm" data-testid="scan-demand"><PackagePlus size={13} /> Add to demand</button>}
                  {erp && <button type="button" onClick={() => setMatchFor(matchFor === r.code ? null : r.code)} className={cx('btn btn-outline btn-sm', matchFor === r.code && 'btn-primary')} data-testid="scan-match"><Wand2 size={13} /> Match{r.suggestions?.length ? ` (${r.suggestions.length})` : '…'}</button>}
                  {erp && r.logId && <button type="button" onClick={async () => { await erp.commands.scan.resolveLog(r.logId!, 'dismissed'); remove(r) }} className="btn btn-ghost btn-sm text-muted">Dismiss</button>}
                  {matchFor === r.code && <div className="w-full flex flex-col gap-1 mt-1" data-testid="scan-suggestions">{(r.suggestions ?? []).length === 0 && <span className="text-muted">No close match — create the product or search manually below.</span>}{(r.suggestions ?? []).map((sg) => <button key={sg.sku} type="button" onClick={() => void attach(r, sg.sku)} className="panel px-2 py-1 text-start flex items-center gap-2 hover:border-primary/40"><Link2 size={12} className="text-muted" /><span className="flex-1 min-w-0 truncate"><Num className="font-medium">{sg.sku}</Num> · {sg.name}</span><span className="text-2xs text-muted">{sg.reason}</span></button>)}</div>}
                </div>}
              </div>) })}
          </div>
          <div className="mt-2 flex justify-end"><ActionButton onClick={addAll} disabled={ready.length === 0} disabledReason="Scan or pick at least one known, active item" icon={<Plus size={14} />} data-testid={`scan-add-all-${area}`}>{t('a.addAll')} ({ready.reduce((a, s) => a + s.qty, 0)})</ActionButton></div>
        </div>
      </div>
    </div>
  )
}
