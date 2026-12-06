import { useEffect, useMemo, useState } from 'react'
import { MessageSquare, Plus, Send } from 'lucide-react'
import { cx, fmtRelative, fmtTime } from '@/lib/format'
import { useT } from '@/i18n'
import { useErp } from '@/services/ErpContext'
import { useThread, useThreads } from '@/services/live'
import { usePolicies } from '@/services/policiesContext'
import type { Thread } from '@/services/schemas'
import { ActionButton, Badge, HoverActionTrigger, Input, Kebab, Pill, Select, Textarea, useToast } from '@/components/primitives'
import { Page } from '@/components/shared'
import { useWorkspace } from '@/shell/WorkspaceContext'

/** In-app messenger: record-linked threads (order, PO, customer…), queues with SLA, internal vs external messages, WhatsApp hover ⌄ menu. */
export default function Messenger({ params }: { params: Record<string, string> }) {
  const t = useT(); const erp = useErp(); const toast = useToast(); const { policies } = usePolicies(); const { openDrawer } = useWorkspace()
  const threads = useThreads()
  const [queue, setQueue] = useState<Thread['queue'] | 'all'>('all')
  const [activeId, setActiveId] = useState<string | null>(params.id ?? null)
  const thread = useThread(activeId ?? threads[0]?.id ?? null)
  const [text, setText] = useState(''); const [kind, setKind] = useState<'internal' | 'external'>('internal')
  const [newT, setNewT] = useState<{ subject: string; queue: Thread['queue'] } | null>(null)
  useEffect(() => { if (params.id) setActiveId(params.id) }, [params.id])
  const list = useMemo(() => threads.filter((th) => queue === 'all' || th.queue === queue), [threads, queue])
  const openRecord = (th: Thread) => { if (!th.recordRef) return; const map: Record<string, string> = { order: 'order', purchaseOrder: 'po', customer: 'customer360', product: 'item360', sale: 'sale' }; const k = map[th.recordEntity ?? '']; if (k) openDrawer(k as never, k === 'item360' ? { sku: th.recordRef } : { id: th.recordRef }) }
  const send = async () => { if (!thread || !text.trim()) return; await erp.commands.messenger.post(thread.id, text.trim(), kind); setText('') }
  const sla = (th: Thread) => !th.firstResponseAt && th.status === 'open' && Date.now() - th.createdAt > th.slaMinutes * 60000
  return (
    <Page title={t('nav.messenger')} sub={`Queues: support · sales · supplier · internal · SLA breaches alert the SLA agent · external = WhatsApp/SMS mirror (${policies.messaging.whatsapp})`} right={<button type="button" onClick={() => setNewT({ subject: '', queue: 'internal' })} className="btn btn-primary btn-sm"><Plus size={14} /> New thread</button>} testId="messenger">
      <div className="flex flex-wrap gap-1.5">{(['all', 'support', 'sales', 'supplier', 'internal'] as const).map((qn) => <Pill key={qn} label={qn} value={qn === 'all' ? threads.length : threads.filter((th) => th.queue === qn).length} active={queue === qn} onClick={() => setQueue(qn)} />)}</div>
      <div className="flex-1 min-h-0 grid grid-cols-[minmax(0,1fr)] md:grid-cols-[320px_minmax(0,1fr)] gap-3">
        <div className="card overflow-y-auto max-h-[70vh] min-w-0">{list.map((th) => <button key={th.id} type="button" onClick={() => setActiveId(th.id)} className={cx('w-full text-start px-3 py-2 border-b border-line/60 hover:bg-surface-2 hr-parent', thread?.id === th.id && 'bg-primary/5')} data-testid={`thread-${th.id}`}><div className="flex items-center gap-1.5"><span className="font-medium text-sm truncate flex-1">{th.subject}</span>{sla(th) && <Badge tone="danger" className="!text-2xs">SLA</Badge>}<Badge tone={th.status === 'open' ? 'info' : th.status === 'waiting' ? 'warning' : 'neutral'} className="!text-2xs">{th.status}</Badge></div><div className="text-xs text-muted truncate">{th.messages[th.messages.length - 1]?.text ?? '—'}</div><div className="text-2xs text-muted num">{th.queue} · {th.messages.length} msgs · {fmtRelative(th.updatedAt)}</div></button>)}{list.length === 0 && <div className="p-6 text-center text-xs text-muted">No threads</div>}</div>
        <div className="card flex flex-col min-h-[50vh] max-h-[70vh] min-w-0">
          {!thread ? <div className="flex-1 grid place-items-center text-sm text-muted">Pick a thread</div> : <>
            <div className="px-3 py-2 border-b border-line flex items-center gap-2"><MessageSquare size={15} className="text-muted" /><span className="font-medium text-sm flex-1 truncate">{thread.subject}</span>{thread.recordRef && <button type="button" onClick={() => openRecord(thread)} className="chip bg-primary/10 text-primary num">{thread.recordEntity} {thread.recordRef}</button>}<Select value={thread.status} onChange={(e) => erp.commands.messenger.setStatus(thread.id, e.target.value as Thread['status'])} options={[{ value: 'open', label: 'Open' }, { value: 'waiting', label: 'Waiting' }, { value: 'closed', label: 'Closed' }]} className="!w-auto !min-h-[28px] text-xs" /></div>
            <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2 bg-surface-2/30">{thread.messages.map((m) => { const mine = m.from === erp.session.userName; return <div key={m.id} className={cx('group/msg max-w-[78%] rounded-hbc px-3 py-1.5 text-sm relative hr-parent', mine ? 'self-end bg-primary text-on-primary' : m.kind === 'external' ? 'self-start bg-success/15 border border-success/30' : 'self-start bg-surface')}><div className="text-2xs opacity-70 flex items-center gap-1">{m.from.split(' (')[0]} · {fmtTime(m.ts)}{m.kind === 'external' && <Badge tone="success" className="!text-2xs !py-0">external</Badge>}</div><div className="whitespace-pre-wrap">{m.text}</div><HoverActionTrigger className="absolute -top-2 end-1"><Kebab size={12} className="!w-5 !h-5 bg-surface border border-line" width={180} items={[{ label: 'Copy', onClick: () => navigator.clipboard.writeText(m.text) }, { label: 'Quote', onClick: () => setText(`> ${m.text}\n`) }, { label: 'Forward to WhatsApp', onClick: () => window.open(`https://wa.me/?text=${encodeURIComponent(m.text)}`) }]} /></HoverActionTrigger></div> })}</div>
            <div className="border-t border-line p-2 flex flex-col gap-1"><div className="flex items-center gap-2 text-xs"><Select value={kind} onChange={(e) => setKind(e.target.value as 'internal' | 'external')} options={[{ value: 'internal', label: 'Internal note (staff only)' }, { value: 'external', label: 'External (customer / supplier)', disabled: !erp.can('messenger.external') }]} className="!w-auto !min-h-[26px]" /><span className="text-muted">Participants: {thread.participants.join(', ')}</span></div><div className="flex gap-2"><Textarea value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send() } }} placeholder="Type a message… Enter to send, Shift+Enter newline" className="!min-h-[44px]" data-testid="msg-input" /><ActionButton onClick={send} disabled={!text.trim()} icon={<Send size={14} />} data-testid="msg-send">Send</ActionButton></div></div>
          </>}
        </div>
      </div>
      {newT && <div className="card p-3 flex flex-col sm:flex-row gap-2 items-end"><Input value={newT.subject} onChange={(e) => setNewT({ ...newT, subject: e.target.value })} placeholder="Subject" autoFocus /><Select value={newT.queue} onChange={(e) => setNewT({ ...newT, queue: e.target.value as Thread['queue'] })} options={['support', 'sales', 'supplier', 'internal'].map((qn) => ({ value: qn, label: qn }))} className="!w-40" /><ActionButton disabled={!newT.subject.trim()} onClick={async () => { const th = await erp.commands.messenger.open({ subject: newT.subject, queue: newT.queue }); setActiveId(th.id); setNewT(null); toast({ kind: 'success', title: 'Thread created' }) }}>Create</ActionButton><button type="button" onClick={() => setNewT(null)} className="btn btn-ghost">Cancel</button></div>}
    </Page>
  )
}
