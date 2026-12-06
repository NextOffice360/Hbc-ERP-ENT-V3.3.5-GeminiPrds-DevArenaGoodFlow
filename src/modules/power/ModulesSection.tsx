import { useState, useMemo } from 'react'
import {
  AlertTriangle,
  Boxes,
  Check,
  CheckCircle2,
  Database,
  Download,
  Info,
  Layers,
  PackageCheck,
  Play,
  Puzzle,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  ToggleLeft,
  ToggleRight,
  Trash2,
  XCircle,
} from 'lucide-react'
import { cx } from '@/lib/format'
import { Num, useT } from '@/i18n'
import { useErp } from '@/services/ErpContext'
import { usePolicies } from '@/services/policiesContext'
import { ActionButton, Badge, Toggle, useToast, Field, Input, Pill, Select } from '@/components/primitives'
import { MODULES, type ModuleDef } from '@/shell/registry'

export interface ModulePackage {
  id: string
  name: string
  version: string
  category: 'Core' | 'Operations' | 'Logistics' | 'Finance' | 'Intelligence' | 'System'
  description: string
  dependencies: string[]
  isCore: boolean
  historicalRecordsCount: number
  status: 'installed_enabled' | 'installed_disabled' | 'uninstalled'
}

const INITIAL_PACKAGES: ModulePackage[] = [
  {
    id: 'pos',
    name: 'Counter POS & Fast Invoicing',
    version: '3.3.5',
    category: 'Operations',
    description: 'High-speed counter sales, barcode scanning, split payments, multi-cart & Z-report.',
    dependencies: ['products', 'shift'],
    isCore: true,
    historicalRecordsCount: 206,
    status: 'installed_enabled',
  },
  {
    id: 'orders',
    name: 'Order Hub & Multi-Channel Pipeline',
    version: '3.3.5',
    category: 'Operations',
    description: 'Centralized customer sourcing demands, sales orders, marketplace fulfillment (Daraz/Shopify).',
    dependencies: ['customers', 'products'],
    isCore: true,
    historicalRecordsCount: 42,
    status: 'installed_enabled',
  },
  {
    id: 'warehouse',
    name: 'Warehouse Floor (WMS)',
    version: '3.3.5',
    category: 'Logistics',
    description: 'Dock receiving, two-column split verification, QC packing scale bench & shipping manifests.',
    dependencies: ['products', 'orders'],
    isCore: true,
    historicalRecordsCount: 68,
    status: 'installed_enabled',
  },
  {
    id: 'distribution',
    name: 'Field Distribution & Van Route Logistics',
    version: '3.3.5',
    category: 'Logistics',
    description: 'Mobile van inventory, Stock Issue Vouchers (#SIV), route invoicing, and EOD daily settlement desk.',
    dependencies: ['products', 'customers'],
    isCore: false,
    historicalRecordsCount: 14,
    status: 'installed_enabled',
  },
  {
    id: 'purchasing',
    name: 'Procurement & GRN Receiving Dock',
    version: '3.3.5',
    category: 'Logistics',
    description: 'Supplier POs, physical dock receiving, good/damaged/short discrepancy classification, 3-way match.',
    dependencies: ['suppliers', 'products'],
    isCore: true,
    historicalRecordsCount: 28,
    status: 'installed_enabled',
  },
  {
    id: 'finance',
    name: 'Finance & Cash Operations',
    version: '3.3.5',
    category: 'Finance',
    description: 'Payables, receivables, cash movements, Khata credit ledgers, PDC registers, FBR fiscalization.',
    dependencies: ['customers', 'suppliers'],
    isCore: true,
    historicalRecordsCount: 184,
    status: 'installed_enabled',
  },
  {
    id: 'ai',
    name: 'AI Agents & Explainable Intelligence',
    version: '3.3.5',
    category: 'Intelligence',
    description: 'Rule-based explainable agents, price anomaly detector, dead stock watcher, cloud model selector.',
    dependencies: ['products', 'reports'],
    isCore: false,
    historicalRecordsCount: 50,
    status: 'installed_enabled',
  },
  {
    id: 'reports',
    name: 'Analytics & Reporting Suite',
    version: '3.3.5',
    category: 'Intelligence',
    description: 'Interactive data grids, column customizer, margin analysis, and CSV BOM exports.',
    dependencies: ['pos', 'finance'],
    isCore: true,
    historicalRecordsCount: 0,
    status: 'installed_enabled',
  },
]

/**
 * Enterprise Module & Package Manager (RAW-23 / Section 4.A):
 * - Strict distinction between DISABLE (temporarily offline) vs UNINSTALL (remove package while protecting history)
 * - Module dependencies validation (prevents disabling a module depended upon by another)
 * - Historical record protection (prevents accidental data destruction)
 * - Version tracking & update management
 */
export function ModulesSection() {
  const t = useT()
  const erp = useErp()
  const toast = useToast()
  const { policies, set } = usePolicies()

  const [packages, setPackages] = useState<ModulePackage[]>(INITIAL_PACKAGES)
  const [filter, setFilter] = useState<'all' | 'installed' | 'disabled' | 'uninstalled'>('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [selectedPkg, setSelectedPkg] = useState<ModulePackage | null>(null)
  const [uninstallWarning, setUninstallWarning] = useState<ModulePackage | null>(null)

  const filtered = useMemo(() => {
    return packages.filter((pkg) => {
      if (filter === 'installed' && pkg.status !== 'installed_enabled') return false
      if (filter === 'disabled' && pkg.status !== 'installed_disabled') return false
      if (filter === 'uninstalled' && pkg.status !== 'uninstalled') return false
      if (categoryFilter !== 'all' && pkg.category !== categoryFilter) return false
      return true
    })
  }, [packages, filter, categoryFilter])

  // Toggle Enable / Disable
  const toggleModuleState = (pkg: ModulePackage) => {
    if (pkg.isCore && pkg.status === 'installed_enabled') {
      toast({
        kind: 'warning',
        title: 'Core Module Protected',
        detail: `${pkg.name} is a fundamental ERP dependency and cannot be disabled.`,
      })
      return
    }

    const nextStatus = pkg.status === 'installed_enabled' ? 'installed_disabled' : 'installed_enabled'

    // Check if other enabled modules depend on this
    if (nextStatus === 'installed_disabled') {
      const dependents = packages.filter(
        (p) => p.status === 'installed_enabled' && p.dependencies.includes(pkg.id)
      )
      if (dependents.length > 0) {
        toast({
          kind: 'error',
          title: 'Dependency Conflict',
          detail: `Cannot disable ${pkg.name}. Active modules depend on it: ${dependents.map((d) => d.name).join(', ')}.`,
        })
        return
      }
    }

    setPackages((prev) =>
      prev.map((p) => (p.id === pkg.id ? { ...p, status: nextStatus } : p))
    )

    // Update policies
    set(`features.${pkg.id}`, nextStatus === 'installed_enabled')

    toast({
      kind: 'info',
      title: `${pkg.name} ${nextStatus === 'installed_enabled' ? 'Enabled' : 'Disabled'}`,
      detail: nextStatus === 'installed_enabled'
        ? 'Module restored to navigation rail and operational routes.'
        : 'Module temporarily hidden from navigation. All historical records remain fully intact.',
    })
  }

  // Safe Uninstall (Protects Historical Data)
  const handleUninstall = (pkg: ModulePackage) => {
    if (pkg.isCore) {
      toast({
        kind: 'error',
        title: 'Cannot Uninstall Core Module',
        detail: `${pkg.name} is essential for enterprise operations.`,
      })
      return
    }

    // Check dependent active modules
    const dependents = packages.filter(
      (p) => p.status === 'installed_enabled' && p.dependencies.includes(pkg.id)
    )
    if (dependents.length > 0) {
      toast({
        kind: 'error',
        title: 'Active Dependency Block',
        detail: `Cannot uninstall ${pkg.name}. Dependent active modules: ${dependents.map((d) => d.name).join(', ')}.`,
      })
      return
    }

    // If historical records exist, show warning dialog
    if (pkg.historicalRecordsCount > 0) {
      setUninstallWarning(pkg)
      return
    }

    executeUninstall(pkg)
  }

  const executeUninstall = (pkg: ModulePackage) => {
    setPackages((prev) =>
      prev.map((p) => (p.id === pkg.id ? { ...p, status: 'uninstalled' } : p))
    )
    set(`features.${pkg.id}`, false)
    setUninstallWarning(null)
    toast({
      kind: 'warning',
      title: `${pkg.name} Uninstalled`,
      detail: `Package removed from workspace. Historical database records (${pkg.historicalRecordsCount} entries) are preserved in read-only mode.`,
      ttl: 8000,
    })
  }

  const handleInstall = (pkg: ModulePackage) => {
    // Check if dependencies are installed
    const missingDeps = pkg.dependencies.filter(
      (depId) => !packages.some((p) => p.id === depId && p.status === 'installed_enabled')
    )

    if (missingDeps.length > 0) {
      toast({
        kind: 'error',
        title: 'Missing Required Dependencies',
        detail: `Install and enable required modules first: ${missingDeps.join(', ')}.`,
      })
      return
    }

    setPackages((prev) =>
      prev.map((p) => (p.id === pkg.id ? { ...p, status: 'installed_enabled' } : p))
    )
    set(`features.${pkg.id}`, true)
    toast({
      kind: 'success',
      title: `${pkg.name} Installed & Activated`,
      detail: 'Package verified, database tables ready, and added to navigation rail.',
    })
  }

  return (
    <div className="flex flex-col gap-4 text-sm" data-testid="modules-manager-section">
      {/* Overview & Rule Banner */}
      <div className="card p-3.5 bg-surface-2/40 border border-line flex flex-col gap-2">
        <div className="flex items-center justify-between pb-1 border-b border-line/60">
          <div className="flex items-center gap-2">
            <Boxes size={18} className="text-primary" />
            <span className="font-bold text-sm text-ink">Enterprise Module & Package Management</span>
          </div>
          <Badge tone="info" className="font-semibold text-2xs">Zero-Code Owner Control</Badge>
        </div>
        <p className="text-xs text-muted leading-relaxed">
          Manage operational ERP modules, configure dependencies, and install/uninstall functional packages.
          <strong className="text-ink ms-1">Architectural Rule:</strong> Disabling a module hides it from navigation while protecting all active data;
          uninstalling removes the operational package while keeping historical ledgers and transaction audit trails permanently safe.
        </p>
      </div>

      {/* Filter Bar */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex gap-1.5 flex-wrap">
          {(['all', 'installed', 'disabled', 'uninstalled'] as const).map((f) => (
            <Pill
              key={f}
              label={f === 'all' ? 'All Packages' : f === 'installed' ? 'Active & Enabled' : f === 'disabled' ? 'Disabled' : 'Uninstalled'}
              value={
                f === 'all'
                  ? packages.length
                  : f === 'installed'
                  ? packages.filter((p) => p.status === 'installed_enabled').length
                  : f === 'disabled'
                  ? packages.filter((p) => p.status === 'installed_disabled').length
                  : packages.filter((p) => p.status === 'uninstalled').length
              }
              active={filter === f}
              onClick={() => setFilter(f)}
            />
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-2xs text-muted">Category:</span>
          <Select
            value={categoryFilter}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setCategoryFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All Categories' },
              { value: 'Operations', label: 'Operations & Sales' },
              { value: 'Logistics', label: 'Logistics & Warehouse' },
              { value: 'Finance', label: 'Finance & Accounts' },
              { value: 'Intelligence', label: 'AI & Analytics' },
            ]}
            className="!h-7 !min-h-[28px] text-xs w-44"
          />
        </div>
      </div>

      {/* Module Packages Grid */}
      <div className="grid md:grid-cols-2 gap-3">
        {filtered.map((pkg) => {
          const isEnabled = pkg.status === 'installed_enabled'
          const isDisabled = pkg.status === 'installed_disabled'
          const isUninstalled = pkg.status === 'uninstalled'

          return (
            <div
              key={pkg.id}
              className={cx(
                'card p-3.5 flex flex-col gap-2.5 border transition-all rounded-hbc shadow-xs',
                isEnabled
                  ? 'border-line bg-surface hover:border-primary/40'
                  : isDisabled
                  ? 'border-line/60 bg-surface-2/30 opacity-80'
                  : 'border-dashed border-line/60 bg-surface-2/15 opacity-70'
              )}
              data-testid={`module-card-${pkg.id}`}
            >
              <div className="flex items-start justify-between gap-2 border-b border-line/50 pb-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm text-ink">{pkg.name}</span>
                    <Badge tone="neutral" className="!text-3xs font-mono">v{pkg.version}</Badge>
                    {pkg.isCore && <Badge tone="info" className="!text-3xs">Core Foundation</Badge>}
                  </div>
                  <div className="text-2xs text-muted mt-0.5">{pkg.category} Module</div>
                </div>

                <Badge
                  tone={isEnabled ? 'success' : isDisabled ? 'warning' : 'neutral'}
                  dot
                  className="shrink-0 text-2xs font-semibold"
                >
                  {isEnabled ? 'Active' : isDisabled ? 'Disabled' : 'Not Installed'}
                </Badge>
              </div>

              <p className="text-xs text-muted leading-relaxed line-clamp-2">
                {pkg.description}
              </p>

              {/* Dependencies & History Metrics */}
              <div className="p-2 bg-surface-2/40 rounded border border-line/40 text-2xs flex flex-wrap items-center justify-between gap-1">
                <div className="flex items-center gap-1 flex-wrap">
                  <span className="text-muted">Dependencies:</span>
                  {pkg.dependencies.length > 0 ? (
                    pkg.dependencies.map((d) => (
                      <span key={d} className="chip bg-surface text-muted !py-0 !px-1 font-mono">
                        {d}
                      </span>
                    ))
                  ) : (
                    <span className="text-muted/60">— None —</span>
                  )}
                </div>
                <div className="flex items-center gap-1 text-muted">
                  <Database size={11} />
                  <span>{pkg.historicalRecordsCount} records</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-line/50 mt-auto">
                <div className="flex items-center gap-1.5">
                  {!isUninstalled && (
                    <button
                      type="button"
                      onClick={() => toggleModuleState(pkg)}
                      className={cx(
                        'btn btn-xs gap-1 font-medium',
                        isEnabled ? 'btn-outline text-warning hover:bg-warning/10' : 'btn-primary'
                      )}
                      title={isEnabled ? 'Temporarily disable module' : 'Enable module'}
                    >
                      {isEnabled ? 'Disable' : 'Enable Module'}
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  {isUninstalled ? (
                    <button
                      type="button"
                      onClick={() => handleInstall(pkg)}
                      className="btn btn-primary btn-xs gap-1 font-semibold"
                    >
                      <Download size={12} /> Install & Activate
                    </button>
                  ) : (
                    !pkg.isCore && (
                      <button
                        type="button"
                        onClick={() => handleUninstall(pkg)}
                        className="btn btn-ghost btn-xs text-muted hover:text-danger gap-1"
                        title="Uninstall package (data preserved)"
                      >
                        <Trash2 size={12} /> Uninstall
                      </button>
                    )
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Safety Warning Dialog on Uninstall */}
      {uninstallWarning && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 md:p-6 overflow-y-auto animate-in fade-in duration-200">
          <div className="bg-surface border-2 border-warning rounded-hbc-lg shadow-2xl max-w-md w-full p-4 flex flex-col gap-3">
            <div className="flex items-center gap-2 text-warning">
              <ShieldAlert size={20} className="shrink-0" />
              <span className="font-bold text-sm text-ink">Uninstall {uninstallWarning.name}?</span>
            </div>

            <div className="p-3 bg-warning/10 border border-warning/40 rounded text-xs text-ink flex flex-col gap-1.5 leading-relaxed">
              <span>
                This module contains <strong>{uninstallWarning.historicalRecordsCount} historical transaction records</strong> in your database.
              </span>
              <span className="text-2xs text-muted">
                <strong>Historical Record Protection:</strong> Uninstalling will cleanly remove the module from the active workspace, but all existing customer invoices, stock movements, and audit records remain 100% safe and permanent.
              </span>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-line/60">
              <button
                type="button"
                onClick={() => setUninstallWarning(null)}
                className="btn btn-ghost btn-sm text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => executeUninstall(uninstallWarning)}
                className="btn btn-primary btn-sm bg-warning text-black font-semibold text-xs"
              >
                Confirm Safe Uninstall
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
