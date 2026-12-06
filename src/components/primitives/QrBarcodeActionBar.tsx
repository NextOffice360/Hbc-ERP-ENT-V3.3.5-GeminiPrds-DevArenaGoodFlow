import { useEffect, useMemo, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { Copy, Download, Image as ImageIcon, Link2, QrCode } from 'lucide-react'
import { WhatsAppIcon, SmsIcon, EmailIcon, PrinterIcon, SocialShareIcon } from '@/components/shared/BrandIcons'
import { barcodeSvg } from '@/lib/barcode'
import { cx } from '@/lib/format'
import { Num } from '@/i18n'
import { useErpOptional } from '@/services/ErpContext'
import { copyText } from './CopyableValue'
import { Popover } from './Popover'
import { useToastOptional } from './Toast'

export function QrImage({ value, size = 96, className, title }: { value: string; size?: number; className?: string; title?: string }) {
  const [src, setSrc] = useState('')
  useEffect(() => { let ok = true; QRCode.toDataURL(value || ' ', { margin: 1, width: size * 2, errorCorrectionLevel: 'M' }).then((s) => ok && setSrc(s)).catch(() => undefined); return () => { ok = false } }, [value, size])
  return src ? <img src={src} width={size} height={size} alt={title ?? 'QR'} title={title ?? value} className={cx('rounded bg-white', className)} /> : <div style={{ width: size, height: size }} className="bg-surface-2 rounded" />
}
export function BarcodeImage({ value, height = 40, className }: { value: string; height?: number; className?: string }) {
  const { svg, format } = useMemo(() => barcodeSvg(value, { height }), [value, height])
  if (!svg) return <span className="text-xs text-muted">Not encodable</span>
  return <span className={cx('inline-block bg-white rounded max-w-full [&_svg]:max-w-full [&_svg]:h-auto', className)} title={format ?? ''} dangerouslySetInnerHTML={{ __html: svg }} />
}

export type QrShareKind = 'copy-link' | 'copy-code' | 'copy-image' | 'download' | 'whatsapp' | 'sms' | 'email' | 'print' | 'share'
export interface QrBarcodeActionBarProps { code: string; link?: string; barcode?: string; title?: string; shareText?: string; compact?: boolean; showPreview?: boolean; className?: string; onAction?: (kind: QrShareKind) => void }

/** Auto-generated shareable link + QR + barcode with Copy Link / Copy Code / Copy Image and Quick Share (WhatsApp, SMS, Email, PNG, print). */
export function QrBarcodeActionBar({ code, link, barcode, title, shareText, compact, showPreview = true, className, onAction }: QrBarcodeActionBarProps) {
  const toast = useToastOptional()
  const erp = useErpOptional()
  const url = link ?? `${window.location.origin}/#/share/${encodeURIComponent(code)}`
  const text = shareText ?? `${title ?? code}\n${url}`
  const enc = encodeURIComponent(text)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const act = (kind: QrShareKind) => { onAction?.(kind); erp?.adapter.audit({ action: `Share · ${kind}`, entity: 'share', entityId: code, user: erp.session.userName, role: erp.session.role, branchId: erp.session.branchId, deviceId: erp.session.deviceId }).catch(() => undefined) }
  const copy = async (v: string, label: string, kind: QrShareKind) => { await copyText(v); act(kind); toast({ kind: 'success', title: 'Copied!', detail: label }) }
  const toBlob = async (): Promise<Blob | null> => { const c = canvasRef.current ?? document.createElement('canvas'); await QRCode.toCanvas(c, url, { margin: 1, width: 512 }); return new Promise((r) => c.toBlob((b) => r(b), 'image/png')) }
  const copyImage = async () => { try { const b = await toBlob(); if (b && 'ClipboardItem' in window) { await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]); act('copy-image'); toast({ kind: 'success', title: 'QR image copied' }) } else throw new Error('unsupported') } catch { await download() } }
  const download = async () => { const b = await toBlob(); if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `${code}.png`; a.click(); act('download') }
  const print = () => { const w = window.open('', '_blank', 'width=520,height=640'); if (!w) return; const bc = barcode ? barcodeSvg(barcode, { height: 50 }).svg : ''; QRCode.toDataURL(url, { margin: 1, width: 360 }).then((qr) => { w.document.write(`<html><body style="font-family:system-ui;text-align:center;padding:24px"><h3>${title ?? code}</h3><img src="${qr}" width="240"/><div style="margin:12px 0">${bc}</div><div style="font:12px monospace">${url}</div><script>window.onload=()=>window.print()</script></body></html>`); w.document.close(); act('print') }) }
  const share = async () => { if (navigator.share) { try { await navigator.share({ title: title ?? code, text, url }); act('share') } catch { /* cancelled */ } } else await copy(url, 'Link', 'copy-link') }
  return (
    <div className={cx('flex items-center gap-1 flex-wrap', className)}>
      <canvas ref={canvasRef} className="hidden" />
      {showPreview && (
        <Popover width={260} closeOnClick={false} trigger={({ toggle }) => <button type="button" onClick={toggle} className={cx('btn btn-outline', compact && 'btn-sm')} title="QR & barcode preview"><QrCode size={14} /> {!compact && 'QR'}</button>}>
          <div className="p-3 flex flex-col items-center gap-2 text-xs"><QrImage value={url} size={150} />{barcode && <BarcodeImage value={barcode} height={36} />}<div className="text-muted break-all text-center num">{url}</div></div>
        </Popover>
      )}
      <button type="button" onClick={() => copy(url, 'Link', 'copy-link')} className={cx('btn btn-ghost', compact && 'btn-sm')} title="Copy link"><Link2 size={14} /> {!compact && 'Copy Link'}</button>
      <button type="button" onClick={() => copy(code, 'Code', 'copy-code')} className={cx('btn btn-ghost', compact && 'btn-sm')} title="Copy code"><Copy size={14} /> {!compact && <Num>{code}</Num>}</button>
      <button type="button" onClick={copyImage} className={cx('btn btn-ghost', compact && 'btn-sm')} title="Copy QR image"><ImageIcon size={14} /> {!compact && 'Copy Image'}</button>
      <button type="button" onClick={download} className={cx('btn btn-ghost', compact && 'btn-sm')} title="Download PNG"><Download size={14} /></button>
      <span className="w-px h-5 bg-line mx-1" />
      <button type="button" onClick={() => { window.open(`https://wa.me/?text=${enc}`, '_blank', 'noopener'); act('whatsapp') }} className="btn btn-ghost p-1.5 hover:scale-115 active:scale-95 transition-all duration-200 rounded-full hover:bg-emerald-500/10" title="WhatsApp" data-testid="share-whatsapp"><WhatsAppIcon size={20} /></button>
      <button type="button" onClick={() => { window.open(`sms:?body=${enc}`, '_blank'); act('sms') }} className="btn btn-ghost p-1.5 hover:scale-115 active:scale-95 transition-all duration-200 rounded-full hover:bg-sky-500/10" title="SMS" data-testid="share-sms"><SmsIcon size={20} /></button>
      <button type="button" onClick={() => { window.open(`mailto:?subject=${encodeURIComponent(title ?? code)}&body=${enc}`, '_blank'); act('email') }} className="btn btn-ghost p-1.5 hover:scale-115 active:scale-95 transition-all duration-200 rounded-full hover:bg-rose-500/10" title="Email" data-testid="share-email"><EmailIcon size={20} /></button>
      <button type="button" onClick={print} className="btn btn-ghost p-1.5 hover:scale-115 active:scale-95 transition-all duration-200 rounded-full hover:bg-indigo-500/10" title="Print QR + barcode" data-testid="share-print"><PrinterIcon size={20} /></button>
      <button type="button" onClick={share} className="btn btn-ghost p-1.5 hover:scale-115 active:scale-95 transition-all duration-200 rounded-full hover:bg-purple-500/10" title="Quick share" data-testid="share-social"><SocialShareIcon size={20} /></button>
    </div>
  )
}
