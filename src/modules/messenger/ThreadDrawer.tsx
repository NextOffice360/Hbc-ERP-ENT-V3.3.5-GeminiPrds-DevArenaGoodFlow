import { useState } from 'react'
import { fmtTime } from '@/lib/format'
import { useErp } from '@/services/ErpContext'
import { useThread } from '@/services/live'
import { ActionButton, QuickViewDrawer, Textarea } from '@/components/primitives'
import { cx } from '@/lib/format'
import { Section } from '@/components/shared'

export default function ThreadDrawer({ id, open, onClose, index }: { id: string; open: boolean; onClose: () => void; index?: number }) {
  const erp = useErp(); const th = useThread(id); const [text, setText] = useState('')
  return (
    <QuickViewDrawer open={open} onClose={onClose} index={index} width="sm" title={th?.subject ?? 'Thread'} subtitle={th ? `${th.queue} · ${th.status}` : ''} footer={th && <div className="flex gap-2 w-full"><Textarea value={text} onChange={(e) => setText(e.target.value)} className="!min-h-[40px] flex-1" placeholder="Reply…" /><ActionButton size="sm" disabled={!text.trim()} onClick={async () => { await erp.commands.messenger.post(th.id, text.trim()); setText('') }}>Send</ActionButton></div>}>
      <Section title="Conversation" description={th ? `${th.messages.length} messages` : undefined} testId="thread-section"><div className="flex flex-col gap-2 text-sm">{th?.messages.map((m) => <div key={m.id} className={cx('rounded-hbc px-3 py-1.5 max-w-[85%]', m.from === erp.session.userName ? 'self-end bg-primary text-on-primary' : 'bg-surface-2')}><div className="text-2xs opacity-70">{m.from.split(' (')[0]} · {fmtTime(m.ts)}</div>{m.text}</div>)}</div></Section>
    </QuickViewDrawer>
  )
}
