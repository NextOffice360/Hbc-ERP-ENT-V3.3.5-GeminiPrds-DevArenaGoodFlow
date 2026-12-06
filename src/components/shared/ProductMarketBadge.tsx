import { AlertTriangle, CheckCircle, Clock, XCircle } from 'lucide-react'
import { Badge, Tooltip } from '@/components/primitives'
import type { ProductMarketStatus } from '@/services/core/marketIntelligence'

export interface ProductMarketBadgeProps {
  status: ProductMarketStatus
  shortageCount?: number
  reasonText?: string
  className?: string
}

export function ProductMarketBadge({ status, shortageCount = 0, reasonText, className }: ProductMarketBadgeProps) {
  const config = {
    market_unavailable: {
      tone: 'danger' as const,
      icon: <XCircle size={11} />,
      label: 'Market Unavailable',
      desc: reasonText || 'Confirmed unavailable across vendors',
    },
    market_short: {
      tone: 'warning' as const,
      icon: <AlertTriangle size={11} />,
      label: shortageCount > 0 ? `Market Short (${shortageCount})` : 'Market Short',
      desc: reasonText || `${shortageCount} recent shortage reports across suppliers`,
    },
    available: {
      tone: 'success' as const,
      icon: <CheckCircle size={11} />,
      label: 'Market Available',
      desc: 'Consistent vendor fulfillment and healthy market supply',
    },
    dead_stock: {
      tone: 'neutral' as const,
      icon: <Clock size={11} />,
      label: 'Slow Moving',
      desc: reasonText || 'Slow order velocity — avoid over-procuring',
    },
  }[status]

  return (
    <Tooltip content={`${config.label} — ${config.desc}`}>
      <span className={className}>
        <Badge tone={config.tone} className="gap-1 !text-2xs font-semibold select-none inline-flex items-center" data-testid="product-market-badge">
          {config.icon}
          <span>{config.label}</span>
        </Badge>
      </span>
    </Tooltip>
  )
}
