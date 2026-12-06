import { useState } from 'react'
import { BookOpen, Compass, Keyboard, Play } from 'lucide-react'
import { useT } from '@/i18n'
import { Tabs } from '@/components/primitives'
import { Page, startTour } from '@/components/shared'
import { TOURS } from '@/shell/tours'
import { useWorkspace } from '@/shell/WorkspaceContext'
import { ReviewBench } from '@/bench/ReviewBench'

const FLOWS: [string, string][] = [
  ['Open the shop', 'Shop Open / Close → float by denomination → Open. The gate pill turns green in every tab; POS, returns, collections, dispatch unlock.'],
  ['Sell at the counter', 'Counter POS → scan / search / tap → price tier auto-picks by customer type → Charge (F8) → split payment → receipt. Offline sales get a TMP number and sync later.'],
  ['Return & Inspection', 'POS → Return → pick invoice → lines, condition (resaleable / damaged), refund route → credit note; stock and khata update atomically.'],
  ['Khata', 'Customers → row → Collect; cheques with future dates go to the PDC register; reminders through WhatsApp with the policy template.'],
  ['Demand → PO → GRN', 'Demand Notes capture requests; Purchasing → Reorder shows agent proposals grouped by supplier → Draft PO → Send → Receive (GRN) → arrival alerts fire for linked demands.'],
  ['Orders & warehouse', 'Order Hub pipeline → verify (auto-reserve) → Warehouse Floor: pick list by rack → scan to pick → pack & verify → dispatch (gated) → POD with COD hand-over.'],
  ['Close the shop', 'Blind count → variance beyond tolerance opens an approval → Z-report prints from History.'],
  ['Power Panel', 'Every threshold, tax rate, fee, label, role field, channel, provider and hardware option is a setting. Nothing is hardcoded.'],
]
const KEYS: [string, string][] = [['Ctrl K', 'Palette / new tab'], ['/', 'Search'], ['Esc', 'Close top overlay'], ['F6', 'Hold bill'], ['F8', 'Charge'], ['Alt 1…9', 'Switch tab'], ['Ctrl W', 'Close tab'], ['Ctrl \\', 'Split'], ['Ctrl B', 'Rail'], ['Ctrl .', 'Dock']]

export default function Docs() {
  const t = useT(); const [tab, setTab] = useState('flows')
  return (
    <Page title={t('nav.docs')} sub="How the pieces connect · keyboard map · component bench for QA" testId="docs">
      <Tabs active={tab} onChange={setTab} tabs={[{ id: 'flows', label: 'Flows', icon: <BookOpen size={14} /> }, { id: 'keys', label: 'Keyboard', icon: <Keyboard size={14} /> }, { id: 'tours', label: 'Guided tours', icon: <Compass size={14} /> }, { id: 'bench', label: 'Component bench' }]} />
      {tab === 'flows' && <div className="grid md:grid-cols-2 gap-2">{FLOWS.map(([h, b]) => <div key={h} className="card p-3 text-sm"><div className="font-medium mb-1">{h}</div><p className="text-xs text-muted leading-relaxed">{b}</p></div>)}</div>}
      {tab === 'keys' && <div className="card p-3 grid sm:grid-cols-2 gap-2 text-sm">{KEYS.map(([k, v]) => <div key={k} className="flex items-center gap-3"><kbd className="kbd min-w-[72px]">{k}</kbd><span className="text-muted">{v}</span></div>)}</div>}
      {tab === 'tours' && <ToursTab />}
      {tab === 'bench' && <div className="-m-3 md:-m-4"><ReviewBench embedded /></div>}
    </Page>
  )
}

/** Guided tours · spotlight walkthroughs per screen (RAW-07 §5). Opens the screen first, then starts the steps. */
function ToursTab() {
  const { open } = useWorkspace()
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3" data-testid="tours">
      {Object.values(TOURS).map((tr) => <div key={tr.id} className="card p-3 flex flex-col gap-2"><div className="font-medium">{tr.title}</div><ol className="text-xs text-muted list-decimal ps-4 flex flex-col gap-0.5">{tr.steps.map((st) => <li key={st.title}>{st.title}</li>)}</ol><button type="button" data-testid={`tour-start-${tr.id}`} onClick={() => { if (tr.id !== 'shell') open(tr.id); window.setTimeout(() => startTour(tr), tr.id === 'shell' ? 0 : 600) }} className="btn btn-outline btn-sm self-start"><Play size={13} /> Show me around</button></div>)}
    </div>
  )
}
