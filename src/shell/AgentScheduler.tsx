import { useEffect } from 'react'
import { useErp } from '@/services/ErpContext'
import { usePolicies } from '@/services/policiesContext'

/** Background scheduler: agent ticks, due price changes, commission releases, outbox flush. Runs only in the main window. */
export function AgentScheduler() {
  const erp = useErp()
  const { policies } = usePolicies()
  useEffect(() => {
    if (!erp.ready || erp.session.role !== 'owner' && erp.session.role !== 'manager') return
    if (new URLSearchParams(window.location.search).get('popout') === '1') return
    let alive = true
    const tick = async () => { if (!alive) return; try { await erp.commands.stock.applyDuePriceChanges(); await erp.commands.marketing.releaseCommissions(); if (policies.features.agents) await erp.commands.ai.tick() } catch { /* best effort */ } }
    const first = window.setTimeout(tick, 4000)
    const id = window.setInterval(tick, 60000)
    return () => { alive = false; window.clearTimeout(first); window.clearInterval(id) }
  }, [erp.ready, erp.commands, erp.session.role, policies.features.agents])
  return null
}
