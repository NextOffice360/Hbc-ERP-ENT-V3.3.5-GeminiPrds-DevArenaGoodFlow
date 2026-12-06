import { useEffect, useRef, useState } from 'react'
import { Camera, CameraOff, Check, Flashlight, Plus, Minus, ScanLine, SwitchCamera, Trash2, X } from 'lucide-react'
import { cx, fmtPKR } from '@/lib/format'
import { Num, useT } from '@/i18n'
import { useErp } from '@/services/ErpContext'
import { usePolicies } from '@/services/policiesContext'
import { sfx } from '@/lib/sound'
import type { Product } from '@/services/schemas'
import { ActionButton, ActionGuardModal, Badge, PKR } from '@/components/primitives'

type Html5QrcodeT = import('html5-qrcode').Html5Qrcode

export interface ScannedLine {
  product: Product
  qty: number
  scannedAt: number
}

export interface StandaloneMobileScannerModalProps {
  open: boolean
  onClose: () => void
  onAddItems: (items: { product: Product; qty: number }[]) => void
}

/**
 * Dedicated Standalone Mobile Scanner (RAW-22).
 * Designed specifically for smartphones and single-handed right-hand operation:
 * - Full-screen viewfinder targeting camera with animated laser reticle
 * - Continuous fast scanning with instant audio beep & haptic feedback
 * - Front/back camera toggle and flashlight torch controls
 * - Live staged queue with quantity steppers and stock status
 * - Thumb-zone friendly "Add All to Cart" primary action
 */
export function StandaloneMobileScannerModal({
  open,
  onClose,
  onAddItems,
}: StandaloneMobileScannerModalProps) {
  const t = useT()
  const erp = useErp()
  const { policies } = usePolicies()

  const [camOn, setCamOn] = useState(false)
  const [torch, setTorch] = useState(false)
  const [facing, setFacing] = useState<'environment' | 'user'>('environment')
  const [scannedList, setScannedList] = useState<ScannedLine[]>([])
  const [lastCode, setLastCode] = useState<{ code: string; ok: boolean; name?: string } | null>(null)
  const [errorMsg, setErrorMsg] = useState('')

  const scannerRef = useRef<Html5QrcodeT | null>(null)
  const lastScanTime = useRef<number>(0)
  const containerId = 'standalone-mobile-qr-reader'

  const stopScanner = async () => {
    const s = scannerRef.current
    if (s) {
      try {
        if (s.isScanning) await s.stop()
        s.clear()
      } catch {
        /* ignore */
      }
      scannerRef.current = null
    }
    setCamOn(false)
  }

  const startScanner = async (face = facing) => {
    try {
      setErrorMsg('')
      const { Html5Qrcode, Html5QrcodeSupportedFormats: F } = await import('html5-qrcode')
      await stopScanner()

      const s = new Html5Qrcode(containerId, {
        formatsToSupport: [
          F.EAN_13,
          F.EAN_8,
          F.CODE_128,
          F.CODE_39,
          F.QR_CODE,
          F.UPC_A,
          F.UPC_E,
          F.DATA_MATRIX,
        ],
        verbose: false,
      })
      scannerRef.current = s

      await s.start(
        { facingMode: face },
        {
          fps: 15,
          qrbox: (w, h) => ({
            width: Math.min(320, Math.floor(w * 0.85)),
            height: Math.min(180, Math.floor(h * 0.5)),
          }),
          aspectRatio: 1.7778,
        },
        async (decodedText) => {
          const now = Date.now()
          // Debounce repeated scan of same barcode within 1 second
          if (decodedText === lastCode?.code && now - lastScanTime.current < 1000) return
          lastScanTime.current = now

          // Haptic vibration feedback
          if (typeof navigator !== 'undefined' && navigator.vibrate) {
            navigator.vibrate([40, 25, 40])
          }

          // Resolve product
          const resolved = await erp.commands.scan.resolve(decodedText).catch(() => null)
          if (resolved?.product) {
            sfx.scan(true)
            const prod = resolved.product
            setLastCode({ code: decodedText, ok: true, name: prod.name })
            setScannedList((prev) => {
              const idx = prev.findIndex((item) => item.product.sku === prod.sku)
              if (idx >= 0) {
                const next = [...prev]
                next[idx] = { ...next[idx]!, qty: next[idx]!.qty + (resolved.qty || 1) }
                return next
              }
              return [{ product: prod, qty: resolved.qty || 1, scannedAt: Date.now() }, ...prev]
            })
          } else {
            sfx.scan(false)
            setLastCode({ code: decodedText, ok: false })
            if (policies.scan.logUnknown) {
              void erp.commands.scan.logUnknown(decodedText, 'pos-mobile-scanner').catch(() => undefined)
            }
          }
        },
        () => undefined
      )
      setCamOn(true)
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Could not access mobile camera')
      await stopScanner()
    }
  }

  useEffect(() => {
    if (open) {
      const timer = setTimeout(() => {
        startScanner()
      }, 300)
      return () => {
        clearTimeout(timer)
        stopScanner()
      }
    } else {
      stopScanner()
    }
  }, [open, facing]) // eslint-disable-line react-hooks/exhaustive-deps

  const toggleTorch = async () => {
    const s = scannerRef.current
    if (!s) return
    try {
      await s.applyVideoConstraints({
        advanced: [{ torch: !torch } as MediaTrackConstraintSet],
      } as MediaTrackConstraints)
      setTorch(!torch)
    } catch {
      setErrorMsg('Torch not supported on this camera device')
    }
  }

  const switchCamera = async () => {
    const nextFacing = facing === 'environment' ? 'user' : 'environment'
    setFacing(nextFacing)
  }

  const adjustQty = (sku: string, delta: number) => {
    setScannedList((prev) =>
      prev
        .map((item) => (item.product.sku === sku ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0)
    )
  }

  const removeLine = (sku: string) => {
    setScannedList((prev) => prev.filter((item) => item.product.sku !== sku))
  }

  const handleCommit = () => {
    if (scannedList.length > 0) {
      onAddItems(scannedList)
      setScannedList([])
      onClose()
    }
  }

  const totalUnits = scannedList.reduce((sum, item) => sum + item.qty, 0)
  const totalAmount = scannedList.reduce((sum, item) => sum + item.qty * item.product.retail, 0)

  return (
    <ActionGuardModal
      open={open}
      onClose={onClose}
      size="lg"
      testId="standalone-mobile-scanner-modal"
      title={
        <span className="flex items-center gap-2">
          <ScanLine size={18} className="text-primary" />
          <span>Mobile Barcode & QR Scanner</span>
        </span>
      }
      subtitle="Compact camera scanning strip with instant staging queue for fast-paced smartphone counter operations."
      footer={
        <div className="flex items-center justify-between w-full gap-2">
          <div className="text-xs text-muted flex items-center gap-1.5 min-w-0">
            <span>Staged:</span>
            <span className="font-semibold text-ink num">{totalUnits} units</span>
            {totalAmount > 0 && (
              <>
                <span>·</span>
                <span className="font-semibold text-primary num">{fmtPKR(totalAmount)}</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="btn btn-ghost btn-sm">
              {t('a.cancel')}
            </button>
            <ActionButton
              size="md"
              variant="primary"
              disabled={scannedList.length === 0}
              onClick={handleCommit}
              data-testid="scanner-commit-btn"
              className="font-semibold shadow-md gap-1.5"
            >
              <Check size={16} /> Add to Cart ({totalUnits})
            </ActionButton>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-3 py-1">
        {/* Compact Camera Scanning Strip (RAW-23 Section 6.3: compact strip preserving modal area for items & quick actions) */}
        <div className="relative rounded-hbc-md overflow-hidden bg-black/95 border-2 border-primary/40 h-28 shrink-0 flex items-center justify-center shadow-inner" data-testid="compact-camera-strip">
          <div id={containerId} className="w-full h-full object-cover" />

          {/* Compact Scanning Reticle & Laser */}
          {camOn && (
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
              <div className="w-[90%] h-[72%] border border-primary/70 rounded-hbc-sm relative flex items-center">
                <span className="absolute top-0 left-0 w-2.5 h-2.5 border-t-2 border-l-2 border-primary" />
                <span className="absolute top-0 right-0 w-2.5 h-2.5 border-t-2 border-r-2 border-primary" />
                <span className="absolute bottom-0 left-0 w-2.5 h-2.5 border-b-2 border-l-2 border-primary" />
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 border-b-2 border-r-2 border-primary" />
                <div className="w-full h-[2px] bg-red-500 shadow-sm shadow-red-500 animate-pulse" />
              </div>
            </div>
          )}

          {/* Floating Camera Controls (Torch & Camera Switcher) */}
          <div className="absolute top-1.5 right-1.5 flex items-center gap-1 z-10">
            <button
              type="button"
              onClick={toggleTorch}
              className={cx('btn btn-ghost btn-icon-sm rounded-full bg-black/60 text-white hover:bg-black/80', torch && 'text-amber-400')}
              title="Toggle Flashlight / Torch"
              data-testid="scanner-torch-btn"
            >
              <Flashlight size={15} />
            </button>
            <button
              type="button"
              onClick={switchCamera}
              className="btn btn-ghost btn-icon-sm rounded-full bg-black/60 text-white hover:bg-black/80"
              title="Switch Front/Back Camera"
              data-testid="scanner-switch-cam-btn"
            >
              <SwitchCamera size={15} />
            </button>
          </div>

          {!camOn && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center text-white/80">
              <Camera size={28} className="opacity-50" />
              <div className="text-xs">{errorMsg || 'Starting mobile camera scanner...'}</div>
              {errorMsg && (
                <button
                  type="button"
                  onClick={() => startScanner()}
                  className="btn btn-primary btn-sm text-xs mt-1"
                >
                  Retry Camera
                </button>
              )}
            </div>
          )}
        </div>

        {/* Scan Feedback Banner */}
        {lastCode && (
          <div
            className={cx(
              'px-3 py-1.5 rounded-hbc-sm text-xs flex items-center justify-between border transition-all',
              lastCode.ok ? 'bg-success/15 border-success/40 text-success' : 'bg-danger/15 border-danger/40 text-danger'
            )}
            data-testid="scanner-feedback-banner"
          >
            <span className="truncate">
              {lastCode.ok ? `Scanned: ${lastCode.name || lastCode.code}` : `Unknown code: ${lastCode.code} (Logged for demand)`}
            </span>
            <span className="font-mono text-2xs">{lastCode.code}</span>
          </div>
        )}

        {/* Staged Items List - Expanded for Fast Touch Operation (RAW-23) */}
        <div className="flex flex-col gap-1.5 flex-1 min-h-[160px] max-h-[46vh] overflow-y-auto">
          <div className="text-xs font-semibold text-ink flex items-center justify-between">
            <span>Scanned Queue ({scannedList.length} items)</span>
            {scannedList.length > 0 && (
              <button
                type="button"
                onClick={() => setScannedList([])}
                className="text-2xs text-muted hover:text-danger flex items-center gap-1"
              >
                <Trash2 size={11} /> Clear queue
              </button>
            )}
          </div>

          {scannedList.length === 0 ? (
            <div className="p-4 rounded-hbc-sm bg-surface-2/40 border border-line/60 text-center text-xs text-muted">
              Point camera at auto-part barcodes or QR codes. Scanned items appear here with live quantity controls.
            </div>
          ) : (
            scannedList.map((item) => (
              <div
                key={item.product.sku}
                className="panel p-2 flex items-center justify-between gap-2 text-xs bg-surface-2/30 border border-line/60 rounded-hbc-sm"
                data-testid={`staged-item-${item.product.sku}`}
              >
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-ink truncate">{item.product.name}</div>
                  <div className="text-2xs text-muted flex items-center gap-2 num mt-0.5">
                    <span>{item.product.sku}</span>
                    <span>·</span>
                    <span>Retail: {fmtPKR(item.product.retail)}</span>
                  </div>
                </div>

                {/* Single-Handed Thumb Stepper Controls */}
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => adjustQty(item.product.sku, -1)}
                    className="btn btn-ghost btn-icon-sm w-7 h-7 rounded border border-line"
                    aria-label="Decrease quantity"
                  >
                    <Minus size={12} />
                  </button>
                  <span className="w-8 text-center font-bold num text-sm">{item.qty}</span>
                  <button
                    type="button"
                    onClick={() => adjustQty(item.product.sku, 1)}
                    className="btn btn-ghost btn-icon-sm w-7 h-7 rounded border border-line"
                    aria-label="Increase quantity"
                  >
                    <Plus size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeLine(item.product.sku)}
                    className="btn btn-ghost btn-icon-sm text-muted hover:text-danger ms-1"
                    aria-label="Remove item"
                  >
                    <X size={13} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </ActionGuardModal>
  )
}
