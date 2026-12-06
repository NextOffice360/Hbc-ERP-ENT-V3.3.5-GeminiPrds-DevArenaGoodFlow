import { useState, type ReactNode } from 'react'
import { Check, Copy, Eye, EyeOff } from 'lucide-react'
import { cx } from '@/lib/format'
import { Num, useT } from '@/i18n'

export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true }
  catch { try { const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); return true } catch { return false } }
}

export interface CopyableValueProps { value: string; display?: ReactNode; kind?: 'sku' | 'phone' | 'id' | 'iban' | 'key' | 'text'; masked?: boolean; className?: string; iconOnly?: boolean; title?: string; onCopied?: (value: string) => void }

/** One-click copy for SKUs / IDs / phones / IBANs / API keys with "Copied!" feedback; secrets can be masked with reveal. */
export function CopyableValue({ value, display, kind = 'text', masked, className, iconOnly, title, onCopied }: CopyableValueProps) {
  const [ok, setOk] = useState(false)
  const [revealed, setRevealed] = useState(false)
  const t = useT()
  const numeric = kind !== 'text'
  const shown = masked && !revealed ? '•'.repeat(Math.max(4, Math.min(12, value.length - 4))) + value.slice(-4) : value
  const copy = async (e: React.MouseEvent) => { e.stopPropagation(); if (await copyText(value)) { setOk(true); onCopied?.(value); window.setTimeout(() => setOk(false), 1200) } }
  return (
    <span className={cx('group/copy inline-flex items-center gap-1 max-w-full', className)}>
      <button type="button" onClick={copy} title={title ?? `${t('a.copy')} · ${value}`} className="inline-flex items-center gap-1 rounded hover:bg-surface-2 px-0.5 min-w-0 max-w-full">
        {!iconOnly && <span className="truncate">{display ?? (numeric ? <Num className={kind === 'key' || kind === 'iban' ? 'font-mono' : ''}>{shown}</Num> : shown)}</span>}
        {ok ? <span className="text-2xs text-success inline-flex items-center gap-0.5 shrink-0"><Check size={11} /> {t('a.copied')}</span> : <Copy size={11} className={cx('text-muted shrink-0', !iconOnly && 'opacity-0 group-hover/copy:opacity-100 transition-opacity')} />}
      </button>
      {masked && <button type="button" onClick={(e) => { e.stopPropagation(); setRevealed((r) => !r) }} className="text-muted hover:text-ink" aria-label={revealed ? 'Hide' : 'Reveal'}>{revealed ? <EyeOff size={12} /> : <Eye size={12} />}</button>}
    </span>
  )
}
