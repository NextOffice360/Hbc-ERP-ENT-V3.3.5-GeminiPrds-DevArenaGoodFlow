import type { ReactNode } from 'react'
import { Copy, MessageSquare } from 'lucide-react'
import { WhatsAppIcon, PhoneCallIcon, SmsIcon, EmailIcon } from '@/components/shared/BrandIcons'
import { cx, waNumber } from '@/lib/format'
import { Num, useT } from '@/i18n'
import { useErpOptional } from '@/services/ErpContext'
import { MenuList, Popover } from './Popover'
import { copyText } from './CopyableValue'
import { useToastOptional } from './Toast'

export type ContactActionKind = 'call' | 'whatsapp' | 'sms' | 'email' | 'messenger' | 'copy'
export interface ContactActionPopoverProps { phone: string; name?: string; email?: string; context?: string; recordRef?: string; children?: ReactNode; className?: string; onAction?: (kind: ContactActionKind, href?: string) => void; onMessenger?: () => void }

/** Clicking a phone opens Call · WhatsApp (prefilled with the active record) · SMS · Email · In-App Messenger · Copy; every action is audited. */
export function ContactActionPopover({ phone, name, email, context, recordRef, children, className, onAction, onMessenger }: ContactActionPopoverProps) {
  const t = useT()
  const erp = useErpOptional()
  const toast = useToastOptional()
  if (!phone) return <span className="text-muted">—</span>
  const msg = encodeURIComponent(`Assalam o Alaikum${name ? ' ' + name : ''}, Haseeb Autos se.${context ? ' ' + context : ''}${recordRef ? ` (${recordRef})` : ''}`)
  const act = (kind: ContactActionKind, href?: string) => {
    onAction?.(kind, href)
    erp?.adapter.audit({ action: `Contact · ${kind}`, entity: 'contact', entityId: phone, detail: recordRef, user: erp.session.userName, role: erp.session.role, branchId: erp.session.branchId, deviceId: erp.session.deviceId }).catch(() => undefined)
    if (href) window.open(href, '_blank', 'noopener')
  }
  const items = [
    { label: t('a.call'), icon: <PhoneCallIcon size={16} />, sub: phone, onClick: () => act('call', `tel:${phone.replace(/[^\d+]/g, '')}`) },
    { label: t('a.whatsapp'), icon: <WhatsAppIcon size={16} />, sub: 'Prefilled with record details', onClick: () => act('whatsapp', `https://wa.me/${waNumber(phone)}?text=${msg}`) },
    { label: t('a.sms'), icon: <SmsIcon size={16} />, onClick: () => act('sms', `sms:${phone.replace(/[^\d+]/g, '')}?body=${msg}`) },
    { label: t('a.email'), icon: <EmailIcon size={16} />, disabled: !email, sub: email, onClick: () => act('email', `mailto:${email}?subject=Haseeb%20Autos&body=${msg}`) },
    { label: t('a.messenger'), icon: <MessageSquare size={14} />, onClick: () => { act('messenger'); onMessenger?.() } },
    { divider: true, label: '' },
    { label: t('a.copy'), icon: <Copy size={14} />, onClick: async () => { await copyText(phone); act('copy'); toast({ kind: 'success', title: t('a.copied'), detail: phone }) } },
  ]
  return (
    <Popover width={250} trigger={({ toggle }) => <button type="button" onClick={(e) => { e.stopPropagation(); toggle() }} className={cx('inline-flex items-center gap-1 text-primary hover:underline underline-offset-2', className)} title="Call · WhatsApp · SMS · Email · Messenger">{children ?? <Num>{phone}</Num>}</button>}>
      {(close) => <div><div className="px-3 pt-2 pb-1 text-xs text-muted border-b border-line"><div className="font-medium text-ink truncate">{name ?? 'Contact'}</div><Num>{phone}</Num></div><MenuList items={items} close={close} /></div>}
    </Popover>
  )
}
