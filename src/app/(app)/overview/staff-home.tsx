import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { formatNGN, formatDate } from '@/lib/utils';
import { Card, CardHeader, StatCard, EmptyState, Badge, ErrorState } from '@/components/ui';
import { PageHeader } from '@/components/page-header';
import { label } from '@/lib/constants';
import { leadTone } from '@/lib/ui-helpers';
import { InstallApp } from '@/components/pwa';

type Profile = { id: string; full_name: string | null; email: string };

function greeting() {
  const h = Number(new Date().toLocaleString('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Africa/Lagos' }));
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

/** Staff home: "My day" — only what this person needs to act on. All reads are RLS-scoped. */
export async function StaffHome({ profile }: { profile: Profile }) {
  const supabase = await createClient();
  const nowIso = new Date().toISOString();

  const [tasksRes, prospectsRes, commRes, chatRes, notesRes] = await Promise.all([
    supabase.from('tasks').select('id, title, status, priority, due_at').eq('assigned_to', profile.id).in('status', ['todo', 'in_progress']).order('due_at', { ascending: true, nullsFirst: false }).limit(50),
    supabase.from('outreach_activities').select('id, company_name:lead_name, status:lead_status, next_follow_up_at, created_at').not('lead_status', 'in', '(converted,not_interested)').order('created_at', { ascending: false }).limit(100),
    supabase.from('commission_entries').select('commission_amount, status').eq('staff_id', profile.id),
    supabase.from('chat_messages').select('id, body, sender_name, created_at').order('created_at', { ascending: false }).limit(3),
    supabase.from('notes').select('id, title, body').eq('owner_id', profile.id).eq('pinned', true).order('updated_at', { ascending: false }).limit(3)
  ]);

  const err = [tasksRes.error, prospectsRes.error].find(Boolean);
  const tasks = tasksRes.data ?? [];
  const prospects = prospectsRes.data ?? [];
  const toMessage = prospects.filter((p) => p.status === 'new');
  const followUps = prospects.filter((p) => p.next_follow_up_at && p.next_follow_up_at <= nowIso);
  const overdue = tasks.filter((t) => t.due_at && t.due_at < nowIso);
  const commissions = commRes.data ?? [];
  const sum = (st: string) => commissions.filter((c) => c.status === st).reduce((a, c) => a + Number(c.commission_amount), 0);
  const chat = chatRes.data ?? [];
  const notes = notesRes.data ?? [];

  return (
    <>
      <PageHeader
        eyebrow="Staff · My day"
        title={`${greeting()}, ${profile.full_name?.split(' ')[0] ?? 'there'}`}
        description="Your tasks, follow-ups and leads to message — in order of what to do first."
      >
        <Link href="/outreach" className="inline-flex min-h-9 items-center rounded-[6px] bg-gold px-3 text-xs font-semibold text-on-gold hover:bg-gold-light">Open outreach</Link>
      </PageHeader>

      {err ? <div className="mb-5"><ErrorState title="Some items could not be loaded" message={err.message} /></div> : null}

      <section aria-label="My numbers" className="vc-enter mb-5 flex flex-wrap gap-3">
        <StatCard label="My open tasks" value={tasks.length} tone={overdue.length ? 'red' : undefined} hint={overdue.length ? `${overdue.length} overdue` : 'All on track'} href="/tasks" />
        <StatCard label="To message" value={toMessage.length} tone={toMessage.length ? 'gold' : undefined} hint="New leads, not yet contacted" href="/outreach" />
        <StatCard label="Follow-ups due" value={followUps.length} tone={followUps.length ? 'red' : undefined} />
        <StatCard label="Commission earned" value={formatNGN(sum('approved') + sum('paid'))} hint={`${formatNGN(sum('pending'))} awaiting approval`} href="/commissions" />
      </section>

      <div className="vc-enter mb-5 flex flex-wrap gap-4">
        <Card className="min-w-0 flex-[1_1_320px] overflow-hidden">
          <CardHeader title="My tasks" subtitle="Soonest due first" action={<Link href="/tasks" className="text-xs text-gold hover:text-gold-light">All tasks</Link>} />
          {tasks.length === 0 ? <EmptyState title="No open tasks" hint="You're clear. Check outreach for leads to message." /> : (
            <ul>
              {tasks.slice(0, 7).map((t) => {
                const late = t.due_at && t.due_at < nowIso;
                return (
                  <li key={t.id} className="flex items-center justify-between gap-3 border-b border-line/60 px-4 py-2.5 text-sm last:border-0">
                    <span className="min-w-0">
                      <span className="block truncate">{t.title}</span>
                      <span className={`text-[11px] ${late ? 'text-danger' : 'text-muted'}`}>{t.due_at ? `Due ${formatDate(t.due_at)}` : 'No due date'}</span>
                    </span>
                    <Badge tone={t.priority === 'urgent' ? 'red' : t.priority === 'high' ? 'amber' : 'neutral'}>{t.priority}</Badge>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card className="min-w-0 flex-[1_1_320px] overflow-hidden">
          <CardHeader title="Leads to message" subtitle="Open one, then use the WhatsApp / email buttons" action={<Link href="/outreach?status=not_messaged" className="text-xs text-gold hover:text-gold-light">View all</Link>} />
          {toMessage.length === 0 ? <EmptyState title="Everyone has been contacted" /> : (
            <ul>
              {toMessage.slice(0, 7).map((p) => (
                <li key={p.id} className="border-b border-line/60 last:border-0">
                  <Link href="/outreach" className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm hover:bg-surface-2">
                    <span className="min-w-0">
                      <span className="block truncate">{p.company_name}</span>
                      <span className="text-[11px] text-muted">Added {formatDate(p.created_at)}</span>
                    </span>
                    <Badge tone={leadTone[p.status]}>{label(p.status)}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="vc-enter flex flex-wrap gap-4">
        <Card className="min-w-0 flex-[1_1_320px] overflow-hidden">
          <CardHeader title="Follow-ups due" />
          {followUps.length === 0 ? <EmptyState title="No follow-ups due" /> : (
            <ul>
              {followUps.slice(0, 6).map((p) => (
                <li key={p.id} className="border-b border-line/60 last:border-0">
                  <Link href="/outreach" className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm hover:bg-surface-2">
                    <span className="truncate">{p.company_name}</span>
                    <span className="shrink-0 text-xs text-danger">{formatDate(p.next_follow_up_at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="min-w-0 flex-[1_1_320px] overflow-hidden">
          <CardHeader title="Team chat" action={<Link href="/chat" className="text-xs text-gold hover:text-gold-light">Open chat</Link>} />
          {chat.length === 0 ? <EmptyState title="No messages yet" /> : (
            <ul>
              {chat.map((m) => (
                <li key={m.id} className="border-b border-line/60 px-4 py-2.5 text-sm last:border-0">
                  <p className="text-[11px] text-muted">{m.sender_name} · {formatDate(m.created_at)}</p>
                  <p className="line-clamp-2">{m.body}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="min-w-0 flex-[1_1_320px] overflow-hidden">
          <CardHeader title="Install Vector Control" subtitle="Keep your staff workspace one tap away" />
          <div className="px-4 pb-4"><InstallApp /></div>
        </Card>

        <Card className="min-w-0 flex-[1_1_320px] overflow-hidden">
          <CardHeader title="Pinned notes" action={<Link href="/notes" className="text-xs text-gold hover:text-gold-light">All notes</Link>} />
          {notes.length === 0 ? <EmptyState title="No pinned notes" hint="Pin a note to keep it here." /> : (
            <ul>
              {notes.map((n) => (
                <li key={n.id} className="border-b border-line/60 px-4 py-2.5 text-sm last:border-0">
                  <p className="font-medium">{n.title || 'Untitled'}</p>
                  <p className="line-clamp-2 text-xs text-muted">{n.body}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
