import { Activity, ArrowDown, ArrowUp, Columns3, Copy, Download, ExternalLink, EyeOff, MessageSquare, PanelRight, Pin, PinOff, RefreshCw, Sparkles } from 'lucide-react'
import { Kebab, type MenuItem } from './Popover'

export type CollapseDefault = 'expanded' | 'collapsed' | 'remember'

/** Handlers are optional — an item only appears when its handler is provided, so every block shows exactly what it can do. */
export interface BlockMenuHandlers {
  onMoveUp?: () => void; onMoveDown?: () => void; canMoveUp?: boolean; canMoveDown?: boolean
  onPin?: () => void; pinned?: boolean; onDock?: () => void; onPopOut?: () => void
  onToggleFields?: () => void; onHide?: () => void; onRefresh?: () => void; onExport?: () => void; onCopyText?: () => void
  onAi?: () => void; onDiscuss?: () => void; onActivityLog?: () => void
  collapseDefault?: CollapseDefault; onCollapseDefault?: (d: CollapseDefault) => void
  extra?: MenuItem[]
}

/** Standard `⋮` item set for every screen block, card, panel and widget header. */
export function buildBlockMenu(h: BlockMenuHandlers): MenuItem[] {
  const items: MenuItem[] = []
  if (h.onMoveUp || h.onMoveDown) {
    items.push({ label: 'Move Up', icon: <ArrowUp size={14} />, disabled: h.canMoveUp === false || !h.onMoveUp, onClick: h.onMoveUp })
    items.push({ label: 'Move Down', icon: <ArrowDown size={14} />, disabled: h.canMoveDown === false || !h.onMoveDown, onClick: h.onMoveDown })
  }
  if (h.onPin) items.push({ label: h.pinned ? 'Unpin' : 'Pin to top', icon: h.pinned ? <PinOff size={14} /> : <Pin size={14} />, onClick: h.onPin })
  if (h.onDock) items.push({ label: 'Dock to side panel', icon: <PanelRight size={14} />, onClick: h.onDock })
  if (h.onPopOut) items.push({ label: 'Pop out', icon: <ExternalLink size={14} />, onClick: h.onPopOut })
  if (items.length) items.push({ divider: true, label: '' })
  if (h.onToggleFields) items.push({ label: 'Show / Hide Fields', icon: <Columns3 size={14} />, onClick: h.onToggleFields })
  if (h.onHide) items.push({ label: 'Hide Block', icon: <EyeOff size={14} />, onClick: h.onHide })
  if (h.onRefresh) items.push({ label: 'Refresh', icon: <RefreshCw size={14} />, onClick: h.onRefresh })
  if (h.onExport) items.push({ label: 'Export / Print', icon: <Download size={14} />, onClick: h.onExport })
  if (h.onCopyText) items.push({ label: 'Copy Styled Text', icon: <Copy size={14} />, sub: 'WhatsApp / Email ready', onClick: h.onCopyText })
  if (h.onAi || h.onDiscuss || h.onActivityLog) {
    items.push({ divider: true, label: '' })
    if (h.onAi) items.push({ label: '✨ AI Suggestions', icon: <Sparkles size={14} />, onClick: h.onAi })
    if (h.onDiscuss) items.push({ label: '💬 Discuss', icon: <MessageSquare size={14} />, onClick: h.onDiscuss })
    if (h.onActivityLog) items.push({ label: 'Activity Log', icon: <Activity size={14} />, onClick: h.onActivityLog })
  }
  if (h.onCollapseDefault) {
    items.push({ divider: true, label: '' })
    const d = h.collapseDefault ?? 'remember'
    items.push({ label: 'Always Expanded', checked: d === 'expanded', onClick: () => h.onCollapseDefault!('expanded') })
    items.push({ label: 'Always Collapsed', checked: d === 'collapsed', onClick: () => h.onCollapseDefault!('collapsed') })
    items.push({ label: 'Remember Last State', checked: d === 'remember', onClick: () => h.onCollapseDefault!('remember') })
  }
  if (h.extra?.length) { items.push({ divider: true, label: '' }); items.push(...h.extra) }
  return items
}

export function BlockContextMenu(props: BlockMenuHandlers & { align?: 'start' | 'end'; className?: string; size?: number }) {
  const { align, className, size, ...handlers } = props
  return <Kebab items={buildBlockMenu(handlers)} align={align} className={className} size={size} />
}
