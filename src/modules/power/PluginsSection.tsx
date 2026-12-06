import { useState } from 'react'
import {
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  Globe,
  Key,
  Layers,
  MessageSquare,
  Package,
  Puzzle,
  Receipt,
  Settings,
  ShieldCheck,
  Trash2,
  Truck,
  X,
} from 'lucide-react'
import { cx } from '@/lib/format'
import { Num, useT } from '@/i18n'
import { ActionButton, Badge, Field, Input, Pill, Select, Toggle, useToast } from '@/components/primitives'

export interface PluginItem {
  id: string
  name: string
  version: string
  author: string
  category: 'Courier' | 'Marketplace' | 'Fiscal' | 'Messaging' | 'Payments'
  description: string
  status: 'active' | 'disabled' | 'available'
  icon: string
  configFields: { key: string; label: string; value: string; placeholder: string; secret?: boolean }[]
}

const INITIAL_PLUGINS: PluginItem[] = [
  {
    id: 'daraz-dex',
    name: 'Daraz DEX Logistics & Order Bridge',
    version: '2.1.0',
    author: 'Daraz Open Platform Partner',
    category: 'Marketplace',
    description: 'Real-time order sync, package status webhook, and automated Airway Bill (AWB) generation for Daraz Pakistan.',
    status: 'active',
    icon: 'Store',
    configFields: [
      { key: 'apiKey', label: 'Daraz API Key', value: 'dz_live_88a91b2c4e', placeholder: 'Enter App Key' },
      { key: 'sellerId', label: 'Seller ID', value: 'PK_HASEEB_AUTOS_01', placeholder: 'Seller ID' },
      { key: 'webhookSecret', label: 'Webhook Secret', value: 'whsec_daraz9021', placeholder: 'Webhook Secret', secret: true },
    ],
  },
  {
    id: 'tcs-express',
    name: 'TCS Express API & CN Generator',
    version: '1.4.2',
    author: 'TCS Logistics Pakistan',
    category: 'Courier',
    description: 'Auto-book consignments, fetch tracking numbers, and print standard TCS courier slips directly from the dispatch dock.',
    status: 'active',
    icon: 'Truck',
    configFields: [
      { key: 'clientCode', label: 'TCS Account Client Code', value: 'TCS-LHR-8812', placeholder: 'Client Code' },
      { key: 'apiPassword', label: 'API Password / Token', value: 'tcspass99120', placeholder: 'API Token', secret: true },
      { key: 'costCenter', label: 'Cost Center Code', value: 'LHR-AUTO-01', placeholder: 'Cost Center' },
    ],
  },
  {
    id: 'fbr-pos',
    name: 'FBR Digital Invoicing & Tier-1 POS',
    version: '3.0.1',
    author: 'Federal Board of Revenue (FBR)',
    category: 'Fiscal',
    description: 'Direct fiscalization, QR code verification, and real-time sales tax reporting compliant with Pakistan Sales Tax Act.',
    status: 'active',
    icon: 'Receipt',
    configFields: [
      { key: 'posId', label: 'FBR POS Machine ID', value: 'POS-100291-LHR', placeholder: '100xxx' },
      { key: 'ntn', label: 'Business NTN', value: '8812345-7', placeholder: 'NTN Number' },
      { key: 'authBearer', label: 'FBR API Bearer Token', value: 'fbr_sec_token_99182', placeholder: 'Bearer Token', secret: true },
    ],
  },
  {
    id: 'whatsapp-cloud',
    name: 'WhatsApp Business Cloud API',
    version: '2.5.0',
    author: 'Meta Business Cloud',
    category: 'Messaging',
    description: 'Instant customer demand arrival alerts, digital receipt sharing, and shipment dispatch tracking links via WhatsApp.',
    status: 'active',
    icon: 'MessageSquare',
    configFields: [
      { key: 'phoneNumberId', label: 'Phone Number ID', value: '10293847561', placeholder: 'WhatsApp Phone ID' },
      { key: 'accessToken', label: 'Permanent System User Token', value: 'EAAXx99182a0b1c', placeholder: 'Access Token', secret: true },
    ],
  },
  {
    id: 'shopify-connector',
    name: 'Shopify Webstore Multi-Location Bridge',
    version: '1.8.0',
    author: 'Shopify App Platform',
    category: 'Marketplace',
    description: 'Bi-directional inventory sync and automated order intake from Shopify storefront.',
    status: 'available',
    icon: 'Globe',
    configFields: [
      { key: 'shopUrl', label: 'Shopify Domain', value: '', placeholder: 'haseeb-autos.myshopify.com' },
      { key: 'adminToken', label: 'Admin API Access Token', value: '', placeholder: 'shpat_xxxx', secret: true },
    ],
  },
  {
    id: 'trax-cod',
    name: 'Trax Logistics COD Courier Service',
    version: '1.2.0',
    author: 'Trax Logistics PK',
    category: 'Courier',
    description: 'Nationwide Cash on Delivery shipping, door-to-door pickup, and automated remittance tracking.',
    status: 'available',
    icon: 'Truck',
    configFields: [
      { key: 'apiKey', label: 'Trax API Key', value: '', placeholder: 'Trax API Key' },
    ],
  },
]

/**
 * Enterprise Plugin & Extensions Manager (RAW-23 / Section 4.B):
 * Install, enable, disable, and configure third-party and custom extensions.
 */
export function PluginsSection() {
  const toast = useToast()
  const [plugins, setPlugins] = useState<PluginItem[]>(INITIAL_PLUGINS)
  const [filter, setFilter] = useState<'all' | 'active' | 'available'>('all')
  const [configuringPlugin, setConfiguringPlugin] = useState<PluginItem | null>(null)

  const filtered = plugins.filter((p) => {
    if (filter === 'active' && p.status !== 'active') return false
    if (filter === 'available' && p.status !== 'available') return false
    return true
  })

  const toggleStatus = (id: string) => {
    setPlugins((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p
        const nextStatus = p.status === 'active' ? 'disabled' : 'active'
        toast({
          kind: 'info',
          title: `${p.name} ${nextStatus === 'active' ? 'Activated' : 'Disabled'}`,
        })
        return { ...p, status: nextStatus }
      })
    )
  }

  const handleInstall = (p: PluginItem) => {
    setPlugins((prev) =>
      prev.map((item) => (item.id === p.id ? { ...item, status: 'active' } : item))
    )
    toast({ kind: 'success', title: `${p.name} Installed`, detail: 'Plugin enabled and ready for configuration.' })
    setConfiguringPlugin({ ...p, status: 'active' })
  }

  return (
    <div className="flex flex-col gap-4 text-sm" data-testid="plugins-manager-section">
      {/* Header */}
      <div className="card p-3.5 bg-surface-2/40 border border-line flex flex-col gap-2">
        <div className="flex items-center justify-between pb-1 border-b border-line/60">
          <div className="flex items-center gap-2">
            <Puzzle size={18} className="text-primary" />
            <span className="font-bold text-sm text-ink">Plugin & Extension Ecosystem</span>
          </div>
          <Badge tone="info" className="text-2xs font-semibold">Verified Integrations</Badge>
        </div>
        <p className="text-xs text-muted leading-relaxed">
          Manage third-party integrations, logistics carriers (TCS, Trax), marketplace webhooks (Daraz, Shopify),
          messaging gateways (WhatsApp Cloud API), and fiscal tax compliance adapters (FBR Tier-1).
        </p>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-1.5">
        {(['all', 'active', 'available'] as const).map((f) => (
          <Pill
            key={f}
            label={f === 'all' ? 'All Plugins' : f === 'active' ? 'Active & Configured' : 'Available to Install'}
            value={
              f === 'all'
                ? plugins.length
                : f === 'active'
                ? plugins.filter((p) => p.status === 'active').length
                : plugins.filter((p) => p.status === 'available').length
            }
            active={filter === f}
            onClick={() => setFilter(f)}
          />
        ))}
      </div>

      {/* Plugins Grid */}
      <div className="grid md:grid-cols-2 gap-3">
        {filtered.map((pkg) => {
          const isActive = pkg.status === 'active'
          const isAvailable = pkg.status === 'available'

          return (
            <div
              key={pkg.id}
              className={cx(
                'card p-3.5 flex flex-col gap-2.5 border transition-all rounded-hbc shadow-xs',
                isActive ? 'bg-surface border-line hover:border-primary/40' : 'bg-surface-2/20 border-dashed border-line/60'
              )}
            >
              <div className="flex items-start justify-between gap-2 border-b border-line/50 pb-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm text-ink">{pkg.name}</span>
                    <Badge tone="neutral" className="font-mono text-3xs">v{pkg.version}</Badge>
                  </div>
                  <div className="text-2xs text-muted mt-0.5">{pkg.author} · {pkg.category}</div>
                </div>

                <Badge
                  tone={isActive ? 'success' : isAvailable ? 'neutral' : 'warning'}
                  dot
                  className="shrink-0 text-2xs font-semibold"
                >
                  {isActive ? 'Active' : isAvailable ? 'Available' : 'Disabled'}
                </Badge>
              </div>

              <p className="text-xs text-muted leading-relaxed line-clamp-2">
                {pkg.description}
              </p>

              {/* Actions */}
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-line/50 mt-auto">
                <div className="flex items-center gap-1.5">
                  {isAvailable ? (
                    <button
                      type="button"
                      onClick={() => handleInstall(pkg)}
                      className="btn btn-primary btn-xs gap-1 font-semibold"
                    >
                      <Download size={12} /> Install & Configure
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => toggleStatus(pkg.id)}
                        className={cx(
                          'btn btn-xs font-medium',
                          isActive ? 'btn-outline text-warning' : 'btn-primary'
                        )}
                      >
                        {isActive ? 'Disable' : 'Enable'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfiguringPlugin(pkg)}
                        className="btn btn-ghost btn-xs gap-1 text-primary font-medium"
                      >
                        <Settings size={12} /> Settings
                      </button>
                    </>
                  )}
                </div>

                <span className="text-3xs text-muted font-mono">ID: {pkg.id}</span>
              </div>
            </div>
          )
        })}
      </div>

      {/* Plugin Configuration Drawer */}
      {configuringPlugin && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 md:p-6 overflow-y-auto animate-in fade-in duration-200">
          <div className="bg-surface border border-line rounded-hbc-lg shadow-2xl max-w-lg w-full p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between pb-2 border-b border-line">
              <div className="flex items-center gap-2">
                <Settings size={18} className="text-primary" />
                <span className="font-bold text-sm text-ink">{configuringPlugin.name} Configuration</span>
              </div>
              <button type="button" onClick={() => setConfiguringPlugin(null)} className="p-1 text-muted hover:text-ink">
                <X size={15} />
              </button>
            </div>

            <p className="text-xs text-muted leading-relaxed">
              Enter official credentials and webhooks for <strong>{configuringPlugin.name}</strong>. Credentials are encrypted and securely utilized by backend background workers.
            </p>

            <div className="flex flex-col gap-2.5">
              {configuringPlugin.configFields.map((f, i) => (
                <Field key={f.key} label={f.label}>
                  <Input
                    type={f.secret ? 'password' : 'text'}
                    value={f.value}
                    onChange={(e) => {
                      const updated = configuringPlugin.configFields.map((item, idx) =>
                        idx === i ? { ...item, value: e.target.value } : item
                      )
                      setConfiguringPlugin({ ...configuringPlugin, configFields: updated })
                    }}
                    placeholder={f.placeholder}
                    className="!h-8 text-xs font-mono"
                  />
                </Field>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-line/60">
              <button
                type="button"
                onClick={() => setConfiguringPlugin(null)}
                className="btn btn-ghost btn-sm text-xs"
              >
                Close
              </button>
              <ActionButton
                variant="primary"
                size="sm"
                onClick={() => {
                  setPlugins((prev) =>
                    prev.map((item) => (item.id === configuringPlugin.id ? configuringPlugin : item))
                  )
                  setConfiguringPlugin(null)
                  toast({ kind: 'success', title: 'Plugin Configuration Saved', detail: 'API credentials active.' })
                }}
                className="font-bold gap-1 px-4"
              >
                <Check size={14} /> Save Configuration
              </ActionButton>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
