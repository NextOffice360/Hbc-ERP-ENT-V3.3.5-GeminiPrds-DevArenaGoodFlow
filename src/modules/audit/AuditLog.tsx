import { useMemo, useState } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  Clock,
  FileText,
  Filter,
  History,
  Lock,
  PackageCheck,
  ShieldAlert,
  ShieldCheck,
  Truck,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react'
import { cx, fmtDateTime, fmtPKR, fmtRelative } from '@/lib/format'
import { SkuRef } from '@/components/shared'
import { Num, useT } from '@/i18n'
import { useAuditLog, useBranchesLive, useShifts } from '@/services/live'
import { usePolicies } from '@/services/policiesContext'
import type { AuditEvent, Shift } from '@/services/schemas'
import { ActionButton, Badge, DataAwareTable, Pill, Select, Tabs } from '@/components/primitives'
import { KpiStatCard, Page } from '@/components/shared'
import { useWorkspace } from '@/shell/WorkspaceContext'

/**
 * Enterprise-Grade User Activity & Shift Audit Logs (RAW-23 Area 2).
 * Features:
 * - Immutable hash-chained audit log
 * - Operation result tracking: Success, Blocked, Failed, Reversed
 * - Shift & Employee Activity Dashboard (who opened each shop, working employees, orders/sales/picks per shift)
 * - Chronological employee activity timeline
 * - Filter by employee, branch, shop, shift, module, and result
 */
export default function AuditLog({ params }: { params: Record<string, string> }) {
  const t = useT()
  const { policies } = usePolicies()
  const { openDrawer } = useWorkspace()

  const rows = useAuditLog(4000)
  const shifts = useShifts(100)
  const branches = useBranchesLive()

  const [tab, setTab] = useState<'events' | 'dashboard' | 'timeline'>((params.tab as never) ?? 'events')
  const [entity, setEntity] = useState('all')
  const [resultFilter, setResultFilter] = useState<string>('all')
  const [userFilter, setUserFilter] = useState<string>('all')
  const [branchFilter, setBranchFilter] = useState<string>('all')
  const [shiftFilter, setShiftFilter] = useState<string>(params.shiftId ?? 'all')

  const entities = useMemo(() => [...new Set(rows.map((r) => r.entity))].sort(), [rows])
  const users = useMemo(() => [...new Set(rows.map((r) => r.user))].sort(), [rows])

  // Filtered rows
  const data = useMemo(() => {
    return rows.filter((r) => {
      if (entity !== 'all' && r.entity !== entity) return false
      if (resultFilter !== 'all' && (r.result ?? 'success') !== resultFilter) return false
      if (userFilter !== 'all' && r.user !== userFilter) return false
      if (branchFilter !== 'all' && r.branchId !== branchFilter) return false
      if (shiftFilter !== 'all' && r.shiftId !== shiftFilter) return false
      if (params.q) {
        const q = params.q.toLowerCase()
        const text = `${r.user} ${r.action} ${r.detail ?? ''} ${r.reason ?? ''} ${r.entityId ?? ''}`.toLowerCase()
        if (!text.includes(q)) return false
      }
      return true
    })
  }, [rows, entity, resultFilter, userFilter, branchFilter, shiftFilter, params.q])

  // Cryptographic tamper-evident hash chain check
  const chainOk = useMemo(() => {
    const asc = [...rows].reverse()
    let ok = true
    for (let i = 1; i < asc.length; i++) {
      if (asc[i]!.prevHash && asc[i - 1]!.hash && asc[i]!.prevHash !== asc[i - 1]!.hash) {
        ok = false
        break
      }
    }
    return ok
  }, [rows])

  // Active open shifts & currently working employees
  const openShifts = useMemo(() => shifts.filter((s) => s.status === 'open'), [shifts])
  const activeEmployees = useMemo(() => {
    return [...new Set(openShifts.map((s) => s.openedBy))]
  }, [openShifts])

  const blockedEvents = useMemo(() => {
    return rows.filter((r) => r.result === 'blocked')
  }, [rows])

  // Table Columns
  const columns = useMemo<ColumnDef<AuditEvent, unknown>[]>(() => [
    {
      accessorKey: 'ts',
      header: 'When',
      size: 140,
      meta: { sticky: true, csv: { value: (r) => fmtDateTime(r.ts) } },
      cell: ({ row }) => <Num className="text-muted text-xs">{fmtDateTime(row.original.ts)}</Num>,
    },
    {
      accessorKey: 'result',
      header: 'Result',
      size: 90,
      cell: ({ row }) => {
        const res = row.original.result ?? 'success'
        return (
          <Badge
            tone={res === 'success' ? 'success' : res === 'blocked' ? 'danger' : res === 'failed' ? 'danger' : 'warning'}
            dot
            className="capitalize"
          >
            {res}
          </Badge>
        )
      },
    },
    {
      accessorKey: 'action',
      header: 'Action Performed',
      size: 180,
      cell: ({ row }) => (
        <span className={cx('font-medium text-xs', row.original.result === 'blocked' ? 'text-danger' : 'text-ink')}>
          {row.original.action}
        </span>
      ),
    },
    {
      accessorKey: 'entity',
      header: 'Module / Entity',
      size: 110,
      cell: ({ row }) => <Badge tone="neutral">{row.original.entity}</Badge>,
    },
    {
      accessorKey: 'entityId',
      header: 'Record Reference',
      size: 180,
      cell: ({ row }) =>
        row.original.entity === 'product' && row.original.entityId ? (
          <SkuRef sku={row.original.entityId} size="sm" />
        ) : (
          <span className="font-mono text-2xs text-primary">{row.original.entityId ?? '—'}</span>
        ),
    },
    {
      accessorKey: 'detail',
      header: 'Operation Details / Reason',
      size: 320,
      cell: ({ row }) => (
        <div className="truncate text-xs">
          {row.original.reason ? (
            <span className="text-danger font-medium me-1">[{row.original.reason}]</span>
          ) : null}
          <span>{row.original.detail || '—'}</span>
        </div>
      ),
    },
    {
      accessorKey: 'user',
      header: 'Employee / User',
      size: 160,
      cell: ({ row }) => (
        <span className="text-xs font-medium">
          {row.original.user}
          <span className="text-2xs text-muted block">{t(`role.${row.original.role}`)}</span>
        </span>
      ),
    },
    {
      accessorKey: 'branchId',
      header: 'Branch / Shop',
      size: 120,
      cell: ({ row }) => {
        const b = branches.find((x) => x.id === row.original.branchId)
        return <span className="text-xs text-muted">{b?.name || row.original.branchId || '—'}</span>
      },
    },
    {
      accessorKey: 'shiftId',
      header: 'Shift Session',
      size: 110,
      cell: ({ row }) =>
        row.original.shiftId ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              setShiftFilter(row.original.shiftId!)
              setTab('events')
            }}
            className="font-mono text-2xs text-primary hover:underline"
            title="Filter by this shift"
          >
            {row.original.shiftId}
          </button>
        ) : (
          <span className="text-muted/50 text-2xs">—</span>
        ),
    },
    {
      accessorKey: 'hash',
      header: 'Hash Chain',
      size: 90,
      meta: { defaultHidden: !policies.security.auditHashChain },
      cell: ({ row }) => (
        <Num className="text-muted font-mono text-3xs">{row.original.hash?.slice(0, 8) ?? '—'}</Num>
      ),
    },
  ], [t, policies.security.auditHashChain, branches])

  const openRow = (r: AuditEvent) => {
    if (!r.entityId) return
    const map: Record<string, string> = {
      sale: 'sale',
      product: 'item360',
      customer: 'customer360',
      order: 'order',
      purchaseOrder: 'po',
      supplier: 'supplier',
      shift: 'shift',
      approval: 'approval',
    }
    const k = map[r.entity]
    if (k) openDrawer(k as never, k === 'item360' ? { sku: r.entityId } : { id: r.entityId })
  }

  return (
    <Page
      title={t('nav.audit')}
      sub={`${rows.length} enterprise activity records · append-only · ${policies.security.auditHashChain ? 'cryptographic hash chain' : 'hash chain disabled'}`}
      right={
        <div className="flex items-center gap-2">
          <Badge tone={chainOk ? 'success' : 'danger'} dot>
            <ShieldCheck size={12} /> {chainOk ? 'Hash Chain Intact' : 'Chain Tampered / Broken'}
          </Badge>
        </div>
      }
      testId="audit"
      kpiCards={
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          <KpiStatCard
            compact
            label="Open Shop Shifts"
            value={<Num>{openShifts.length}</Num>}
            tone={openShifts.length > 0 ? 'success' : 'warning'}
            onClick={() => setTab('dashboard')}
          />
          <KpiStatCard
            compact
            label="Working Employees"
            value={<Num>{activeEmployees.length}</Num>}
            tone="primary"
            onClick={() => setTab('dashboard')}
          />
          <KpiStatCard
            compact
            label="Blocked Operations"
            value={<Num>{blockedEvents.length}</Num>}
            tone={blockedEvents.length > 0 ? 'danger' : 'neutral'}
            onClick={() => {
              setResultFilter('blocked')
              setTab('events')
            }}
          />
          <KpiStatCard
            compact
            label="Total Audit Events"
            value={<Num>{rows.length}</Num>}
            onClick={() => {
              setResultFilter('all')
              setTab('events')
            }}
          />
        </div>
      }
    >

      <Tabs
        active={tab}
        onChange={(t) => setTab(t as never)}
        tabs={[
          { id: 'events', label: 'Immutable Audit Trail', count: data.length },
          { id: 'dashboard', label: 'Shift & Employee Dashboard', count: openShifts.length },
          { id: 'timeline', label: 'Chronological Timeline' },
        ]}
      />

      {/* TAB 1: Immutable Audit Trail */}
      {tab === 'events' && (
        <div className="flex flex-col gap-2.5">
          {/* Filter Bar */}
          <div className="card p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs bg-surface-1 border-line/60">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-muted flex items-center gap-1">
                <Filter size={13} /> Filters:
              </span>
              <Select
                value={resultFilter}
                onChange={(e) => setResultFilter(e.target.value)}
                options={[
                  { value: 'all', label: 'All Results' },
                  { value: 'success', label: '✓ Success Only' },
                  { value: 'blocked', label: '✗ Blocked Only' },
                  { value: 'failed', label: '⚠ Failed Only' },
                ]}
                className="!min-h-[28px] !h-7 text-xs w-36"
              />
              <Select
                value={userFilter}
                onChange={(e) => setUserFilter(e.target.value)}
                options={[{ value: 'all', label: 'All Employees' }, ...users.map((u) => ({ value: u, label: u }))]}
                className="!min-h-[28px] !h-7 text-xs w-40"
              />
              <Select
                value={branchFilter}
                onChange={(e) => setBranchFilter(e.target.value)}
                options={[
                  { value: 'all', label: 'All Branches' },
                  ...branches.map((b) => ({ value: b.id, label: b.name })),
                ]}
                className="!min-h-[28px] !h-7 text-xs w-40"
              />
              {shiftFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setShiftFilter('all')}
                  className="chip bg-primary/10 text-primary border border-primary/30 text-2xs"
                >
                  Shift: {shiftFilter} ✕
                </button>
              )}
            </div>

            <div className="flex gap-1.5 flex-wrap">
              <Pill label="All Entities" value={rows.length} active={entity === 'all'} onClick={() => setEntity('all')} />
              {entities.map((e) => (
                <Pill
                  key={e}
                  label={e}
                  value={rows.filter((r) => r.entity === e).length}
                  active={entity === e}
                  onClick={() => setEntity(e)}
                />
              ))}
            </div>
          </div>

          <DataAwareTable<AuditEvent>
            tableId="audit"
            data={data}
            columns={columns}
            getRowId={(r) => String(r.id ?? r.ts)}
            maxHeight="calc(100vh - 350px)"
            exportFileName="audit-log"
            onRowClick={openRow}
            defaultDensity="compact"
          />
        </div>
      )}

      {/* TAB 2: Shift & Employee Activity Dashboard (RAW-23 Requirement 2) */}
      {tab === 'dashboard' && (
        <div className="flex flex-col gap-3" data-testid="shift-activity-dashboard">
          {/* Active Working Shifts */}
          <div className="card p-3 flex flex-col gap-2">
            <div className="font-semibold text-xs uppercase tracking-wider text-muted flex items-center justify-between pb-1 border-b border-line">
              <span className="flex items-center gap-1.5 text-ink">
                <UserCheck size={15} className="text-success" /> Active Operational Shifts & Working Staff
              </span>
              <span className="text-2xs text-muted">{openShifts.length} open shift(s)</span>
            </div>

            {openShifts.length === 0 ? (
              <div className="p-6 text-center text-xs text-muted italic">
                All shop and branch shifts are currently CLOSED. No active operational sessions.
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-3">
                {openShifts.map((s) => {
                  const b = branches.find((x) => x.id === s.branchId)
                  const shiftAudits = rows.filter((r) => r.shiftId === s.id)
                  const salesEvents = shiftAudits.filter((r) => r.entity === 'sale')
                  const orderEvents = shiftAudits.filter((r) => r.entity === 'order')
                  const stockEvents = shiftAudits.filter((r) => r.entity === 'product' || r.entity === 'transfer')

                  return (
                    <div key={s.id} className="card p-3 bg-surface-1 border-line flex flex-col gap-2 shadow-xs">
                      <div className="flex items-center justify-between gap-2 border-b border-line/60 pb-1.5">
                        <div className="flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-success animate-pulse" />
                          <span className="font-bold text-sm text-ink">{b?.name || s.branchId}</span>
                          <span className="text-muted font-mono text-2xs">({s.tillId})</span>
                        </div>
                        <Badge tone="success" dot>Shift Active</Badge>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <span className="text-muted text-2xs block">Opened By</span>
                          <span className="font-semibold text-ink">{s.openedBy}</span>
                        </div>
                        <div>
                          <span className="text-muted text-2xs block">Session Start</span>
                          <span className="text-muted">{fmtDateTime(s.openedAt)}</span>
                        </div>
                        <div>
                          <span className="text-muted text-2xs block">Opening Cash Float</span>
                          <span className="font-semibold num">{fmtPKR(s.openingFloat)}</span>
                        </div>
                        <div>
                          <span className="text-muted text-2xs block">Recorded Activities</span>
                          <span className="font-semibold num">{shiftAudits.length} events</span>
                        </div>
                      </div>

                      <div className="p-2 bg-surface-2/40 rounded-hbc-sm border border-line/50 text-2xs flex items-center justify-between">
                        <span>Sales: <b>{salesEvents.length}</b></span>
                        <span>Orders: <b>{orderEvents.length}</b></span>
                        <span>Stock Moves: <b>{stockEvents.length}</b></span>
                      </div>

                      <div className="flex justify-end pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setShiftFilter(s.id)
                            setTab('events')
                          }}
                          className="btn btn-outline btn-xs gap-1 text-primary"
                        >
                          <FileText size={12} /> View Shift Audit Trail ({shiftAudits.length})
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Blocked Operations & Security Alerts */}
          <div className="card p-3 flex flex-col gap-2">
            <div className="font-semibold text-xs uppercase tracking-wider text-danger flex items-center justify-between pb-1 border-b border-danger/20">
              <span className="flex items-center gap-1.5 font-bold">
                <ShieldAlert size={15} /> Blocked & Unauthorized Transaction Attempts
              </span>
              <span className="text-2xs text-muted">{blockedEvents.length} recorded</span>
            </div>

            {blockedEvents.length === 0 ? (
              <div className="p-4 text-center text-xs text-success flex items-center justify-center gap-1.5">
                <CheckCircle2 size={15} /> Zero blocked security or session violations recorded.
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                {blockedEvents.slice(0, 10).map((be, i) => (
                  <div key={i} className="p-2.5 bg-danger/5 border border-danger/30 rounded-hbc-sm text-xs flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <XCircle size={15} className="text-danger shrink-0" />
                      <div>
                        <div className="font-semibold text-ink">
                          {be.user} · <span className="text-danger">{be.action}</span>
                        </div>
                        <div className="text-2xs text-muted">
                          {be.reason || be.detail || 'Blocked: Shop / branch closed without authorized session'}
                        </div>
                      </div>
                    </div>
                    <div className="text-end shrink-0 text-2xs text-muted num">
                      {fmtDateTime(be.ts)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Historical Shifts Closing Summaries */}
          <div className="card p-3 flex flex-col gap-2">
            <div className="font-semibold text-xs uppercase tracking-wider text-muted flex items-center justify-between pb-1 border-b border-line">
              <span className="flex items-center gap-1.5 text-ink">
                <Clock size={15} /> Closed Shift Histories & Cash Reconciliation
              </span>
              <span className="text-2xs text-muted">{shifts.filter((s) => s.status === 'closed').length} records</span>
            </div>

            <div className="card overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="table-head">
                    <th className="px-2.5 py-1.5 text-start">Shift ID</th>
                    <th className="px-2.5 py-1.5 text-start">Branch</th>
                    <th className="px-2.5 py-1.5 text-start">Opened By</th>
                    <th className="px-2.5 py-1.5 text-start">Closed By</th>
                    <th className="px-2.5 py-1.5 text-end">Float</th>
                    <th className="px-2.5 py-1.5 text-end">Variance</th>
                    <th className="px-2.5 py-1.5 text-start">Closed At</th>
                    <th className="px-2.5 py-1.5 text-end">Audit</th>
                  </tr>
                </thead>
                <tbody>
                  {shifts
                    .filter((s) => s.status === 'closed')
                    .slice(0, 15)
                    .map((s) => {
                      const b = branches.find((x) => x.id === s.branchId)
                      const hasVar = (s.variance ?? 0) !== 0
                      return (
                        <tr key={s.id} className="border-t border-line/60 hover:bg-surface-2">
                          <td className="px-2.5 py-1.5 font-mono font-medium text-primary">{s.id}</td>
                          <td className="px-2.5 py-1.5 font-medium">{b?.name || s.branchId}</td>
                          <td className="px-2.5 py-1.5">{s.openedBy}</td>
                          <td className="px-2.5 py-1.5">{s.closedBy || '—'}</td>
                          <td className="px-2.5 py-1.5 text-end num font-semibold">{fmtPKR(s.openingFloat)}</td>
                          <td
                            className={cx(
                              'px-2.5 py-1.5 text-end num font-semibold',
                              hasVar ? 'text-danger' : 'text-success'
                            )}
                          >
                            {s.variance ? fmtPKR(s.variance) : 'Rs 0'}
                          </td>
                          <td className="px-2.5 py-1.5 text-muted num">{s.closedAt ? fmtDateTime(s.closedAt) : '—'}</td>
                          <td className="px-2.5 py-1.5 text-end">
                            <button
                              type="button"
                              onClick={() => {
                                setShiftFilter(s.id)
                                setTab('events')
                              }}
                              className="btn btn-ghost btn-xs text-primary"
                            >
                              Trail
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Chronological Timeline Stream */}
      {tab === 'timeline' && (
        <div className="card p-3 flex flex-col gap-2" data-testid="audit-chronological-timeline">
          <div className="font-semibold text-xs uppercase tracking-wider text-muted pb-1 border-b border-line">
            Chronological User Activity Timeline
          </div>

          <div className="flex flex-col gap-2 max-h-[600px] overflow-y-auto ps-2">
            {data.slice(0, 50).map((ev, i) => {
              const isBlocked = ev.result === 'blocked'
              const isFailed = ev.result === 'failed'

              return (
                <div key={i} className="flex items-start gap-3 relative pb-2 border-b border-line/40 last:border-0">
                  <div className="mt-1">
                    {isBlocked ? (
                      <XCircle size={16} className="text-danger" />
                    ) : isFailed ? (
                      <AlertTriangle size={16} className="text-warning" />
                    ) : (
                      <CheckCircle2 size={16} className="text-success" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-xs text-ink">{ev.action}</span>
                      <Badge tone="neutral" className="!text-3xs">{ev.entity}</Badge>
                      {ev.entityId && <span className="font-mono text-2xs text-primary">#{ev.entityId}</span>}
                      {ev.shiftId && <span className="text-2xs text-muted">shift: {ev.shiftId}</span>}
                    </div>
                    <div className="text-xs text-ink/80 mt-0.5 truncate">
                      {ev.detail || ev.reason || 'Activity recorded'}
                    </div>
                    <div className="text-2xs text-muted flex items-center gap-2 mt-0.5">
                      <span>By: <strong className="text-ink/80">{ev.user}</strong> ({ev.role})</span>
                      <span>·</span>
                      <span className="num">{fmtRelative(ev.ts)} ({fmtDateTime(ev.ts)})</span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </Page>
  )
}
