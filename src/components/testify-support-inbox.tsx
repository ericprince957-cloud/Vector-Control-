'use client';

import { useCallback, useEffect, useState, useTransition } from 'react';
import { LifeBuoy, Send, RefreshCw } from 'lucide-react';
import { getTestifySupportInbox, getTestifySupportMessages, replyToTestifySupport, updateTestifySupportStatus } from '@/actions/testify-support';
import { cn } from '@/lib/utils';

type Conversation = { id: string; customer_name: string; customer_email: string | null; subject: string; status: 'open'|'pending'|'closed'; last_message_at: string; created_at: string };
type Message = { id: string; sender_type: 'customer'|'support'; sender_name: string; body: string; created_at: string };

const stamp = (value: string) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));

export function TestifySupportInbox({ initial }: { initial: Conversation[] }) {
  const [conversations, setConversations] = useState(initial);
  const [selected, setSelected] = useState(initial[0]?.id || '');
  const [messages, setMessages] = useState<Message[]>([]);
  const [reply, setReply] = useState('');
  const [busy, startTransition] = useTransition();
  const [error, setError] = useState('');

  const refreshList = useCallback(async () => {
    try { setConversations(await getTestifySupportInbox()); } catch (e) { setError(e instanceof Error ? e.message : 'Could not refresh inbox.'); }
  }, []);
  const refreshMessages = useCallback(async (id = selected) => {
    if (!id) { setMessages([]); return; }
    try { setMessages(await getTestifySupportMessages(id)); } catch (e) { setError(e instanceof Error ? e.message : 'Could not load messages.'); }
  }, [selected]);

  useEffect(() => { void refreshMessages(selected); }, [selected, refreshMessages]);
  useEffect(() => {
    const timer = window.setInterval(() => { void refreshList(); void refreshMessages(selected); }, 5000);
    return () => window.clearInterval(timer);
  }, [selected, refreshList, refreshMessages]);

  function sendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || !reply.trim() || busy) return;
    const body = reply.trim();
    startTransition(async () => {
      try { await replyToTestifySupport(selected, body); setReply(''); await refreshMessages(selected); await refreshList(); }
      catch (e) { setError(e instanceof Error ? e.message : 'Reply failed.'); }
    });
  }

  function setStatus(status: 'open'|'pending'|'closed') {
    if (!selected) return;
    startTransition(async () => {
      try { await updateTestifySupportStatus(selected, status); await refreshList(); }
      catch (e) { setError(e instanceof Error ? e.message : 'Status update failed.'); }
    });
  }

  const active = conversations.find(c => c.id === selected);
  return <div className="grid min-h-[620px] overflow-hidden rounded-xl border border-line bg-surface lg:grid-cols-[320px_1fr]">
    <aside className="border-b border-line lg:border-b-0 lg:border-r">
      <div className="flex items-center justify-between border-b border-line px-4 py-4"><div><h2 className="font-semibold">Conversations</h2><p className="text-xs text-muted">{conversations.length} total</p></div><button onClick={() => { void refreshList(); void refreshMessages(); }} className="vc-roundbtn" aria-label="Refresh inbox"><RefreshCw size={15}/></button></div>
      <div className="max-h-[620px] overflow-y-auto">
        {conversations.length ? conversations.map(c => <button key={c.id} onClick={() => setSelected(c.id)} className={cn('w-full border-b border-line px-4 py-4 text-left transition-colors hover:bg-surface-2', selected === c.id && 'bg-surface-2')}>
          <div className="flex items-center justify-between gap-2"><span className="truncate text-sm font-semibold">{c.customer_name}</span><span className={cn('rounded-full px-2 py-0.5 text-[10px] capitalize', c.status === 'open' ? 'bg-emerald-500/10 text-emerald-500' : c.status === 'pending' ? 'bg-amber-500/10 text-amber-500' : 'bg-surface-2 text-muted')}>{c.status}</span></div>
          <p className="mt-1 truncate text-xs text-muted">{c.customer_email || 'Website visitor'}</p><p className="mt-2 text-[11px] text-muted">{stamp(c.last_message_at)}</p>
        </button>) : <p className="px-5 py-12 text-center text-sm text-muted">No TESTIFY ONE conversations yet.</p>}
      </div>
    </aside>
    <section className="flex min-h-[620px] flex-col">
      {active ? <>
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-4"><div className="min-w-0"><h2 className="truncate font-semibold">{active.customer_name}</h2><p className="truncate text-xs text-muted">{active.customer_email || 'No email supplied'} · TESTIFY ONE</p></div><div className="flex items-center gap-2"><select aria-label="Conversation status" value={active.status} onChange={e => setStatus(e.target.value as 'open'|'pending'|'closed')} className="min-h-9 rounded border border-line bg-surface-2 px-2 text-xs"><option value="open">Open</option><option value="pending">Awaiting customer</option><option value="closed">Closed</option></select></div></header>
        <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">{messages.map(m => <div key={m.id} className={cn('flex', m.sender_type === 'support' ? 'justify-end' : 'justify-start')}><div className={cn('max-w-[85%] rounded-lg border px-3 py-2.5', m.sender_type === 'support' ? 'border-gold/30 bg-gold/10' : 'border-line bg-surface-2')}><p className="mb-1 text-[10px] font-semibold text-muted">{m.sender_name} · {stamp(m.created_at)}</p><p className="whitespace-pre-wrap break-words text-sm">{m.body}</p></div></div>)}</div>
        <form onSubmit={sendReply} className="flex gap-2 border-t border-line p-3"><textarea value={reply} onChange={e => setReply(e.target.value)} maxLength={2000} rows={2} placeholder="Reply to the customer…" className="min-h-11 flex-1 resize-y rounded border border-line bg-surface-2 px-3 py-2 text-sm outline-none focus:border-gold"/><button disabled={busy || !reply.trim() || active.status === 'closed'} className="inline-flex min-h-11 items-center gap-2 rounded bg-gold px-4 text-sm font-semibold text-on-gold disabled:opacity-50"><Send size={14}/> Reply</button></form>
      </> : <div className="grid flex-1 place-items-center p-8 text-center"><div><LifeBuoy className="mx-auto size-8 text-gold"/><p className="mt-3 text-sm text-muted">Select a conversation to view and reply.</p></div></div>}
      {error ? <p role="alert" className="border-t border-red-500/20 bg-red-500/5 px-4 py-2 text-xs text-red-400">{error}</p> : null}
    </section>
  </div>;
}
