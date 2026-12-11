import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireFounder } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { formatNGN, formatDate } from '@/lib/utils';
import { Card, CardHeader, StatCard, Badge } from '@/components/ui';
import { PageHeader } from '@/components/page-header';
import { ConversionReviewControls } from '@/components/conversion-review-controls';
import { reviewLeadConversionRequest } from '@/actions/outreach';

export const metadata: Metadata = { title: 'Staff payout profile' };
export const dynamic = 'force-dynamic';

export default async function StaffPayoutProfile({ params }: { params: Promise<{ id: string }> }) {
  await requireFounder();
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: person }, { data: bank }, { data: entries, error }, { data: tasks }, { data: deals }, { data: outreach }, { data: lastLog }, { data: activityLogs }, { data: conversionRequests }] = await Promise.all([
    supabase.from('profiles').select('id, full_name, email, role, is_active').eq('id', id).maybeSingle(),
    supabase.from('staff_bank_accounts').select('bank_name, account_name, account_number, updated_at').eq('user_id', id).maybeSingle(),
    supabase.from('commission_entries').select('id, commission_amount, status, client_name, deal_title, created_at, payout_reference').eq('staff_id', id).order('created_at', { ascending: false }),
    supabase.from('tasks').select('id, status, due_at').eq('assigned_to', id),
    supabase.from('deals').select('id, status').eq('assigned_to', id),
    supabase.from('outreach_activities').select('id, lead_name, contact_name, phone, email, channel, direction, subject, message_summary, outcome, lead_status, contacted_at, next_follow_up_at, created_at, live_client_id, source').eq('created_by', id).order('created_at', { ascending: false }),
    supabase.from('audit_logs').select('created_at').eq('actor_id', id).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    supabase.from('audit_logs').select('id, action, entity_type, entity_id, details, created_at').eq('actor_id', id).order('created_at', { ascending: false }).limit(500),
    supabase.from('lead_conversion_requests').select('id, outreach_id, proposed_price, staff_note, status, founder_note, created_at, reviewed_at').eq('staff_id', id).order('created_at', { ascending: false })
  ]);
  if (!person || person.role === 'founder') notFound();
  const rows = entries ?? [];
  const outreachRows = outreach ?? [];
  const requestRows = conversionRequests ?? [];
  const leadNames = new Map(outreachRows.map((lead) => [lead.id, lead.lead_name]));
  const total = (status: string) => rows.filter((r) => r.status === status).reduce((sum, r) => sum + Number(r.commission_amount), 0);
  const unpaid = total('pending') + total('approved');
  return (
    <>
      <PageHeader title={person.full_name || 'Staff member'} description={person.email}>
        <Link href="/staff" className="text-xs text-gold hover:text-gold-light">Back to staff</Link>
      </PageHeader>
      <section className="mb-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard label="Awaiting approval" value={formatNGN(total('pending'))} />
        <StatCard label="Approved · unpaid" value={formatNGN(total('approved'))} tone="gold" />
        <StatCard label="Total paid" value={formatNGN(total('paid'))} tone="green" />
        <StatCard label="Outstanding commission" value={formatNGN(unpaid)} />
      </section>
      <Card className="mb-5">
        <CardHeader title="Performance overview" subtitle="Live counts from this staff member's assigned work and recorded activity." />
        <div className="grid grid-cols-2 gap-4 p-4 sm:grid-cols-4">
          <div><p className="text-xs text-muted">Outreach logged</p><p className="mt-1 text-2xl font-semibold tabular-nums">{outreachRows.length}</p></div>
          <div><p className="text-xs text-muted">Deals won</p><p className="mt-1 text-2xl font-semibold tabular-nums">{deals?.filter((deal) => deal.status === 'won').length ?? 0}</p></div>
          <div><p className="text-xs text-muted">Active pipeline</p><p className="mt-1 text-2xl font-semibold tabular-nums">{deals?.filter((deal) => !['won', 'lost'].includes(deal.status)).length ?? 0}</p></div>
          <div><p className="text-xs text-muted">Tasks completed</p><p className="mt-1 text-2xl font-semibold tabular-nums">{tasks?.filter((task) => task.status === 'done').length ?? 0}</p></div>
        </div>
        <div className="border-t border-line px-4 py-3 text-xs text-muted">
          Open tasks: {tasks?.filter((task) => ['todo', 'in_progress'].includes(task.status)).length ?? 0}
          {' · '}Last recorded activity: {lastLog?.created_at ? formatDate(lastLog.created_at) : 'No activity recorded'}
        </div>
      </Card>

      <Card className="mb-5">
        <CardHeader title="Conversion requests" subtitle="Staff cannot confirm a client themselves. Review every request here." />
        {requestRows.length ? <div className="divide-y divide-line">
          {requestRows.map((request) => (
            <div key={request.id} className="space-y-3 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><p className="font-medium">{leadNames.get(request.outreach_id) || 'Lead'}</p><p className="mt-1 text-xs text-muted">Submitted {formatDate(request.created_at)} · Proposed {formatNGN(request.proposed_price)}</p></div>
                <Badge tone={request.status === 'approved' ? 'green' : request.status === 'rejected' ? 'red' : 'gold'}>{request.status}</Badge>
              </div>
              {request.staff_note ? <p className="text-sm text-muted">Staff note: {request.staff_note}</p> : null}
              {request.founder_note ? <p className="text-sm text-muted">Founder note: {request.founder_note}</p> : null}
              {request.status === 'pending' ? <ConversionReviewControls requestId={request.id} action={reviewLeadConversionRequest} /> : null}
            </div>
          ))}
        </div> : <p className="p-4 text-sm text-muted">No conversion requests from this staff member.</p>}
      </Card>

      <Card className="mb-5">
        <CardHeader title="Lead & outreach history" subtitle="Read-only record of every lead this staff member has added and worked on." />
        {outreachRows.length ? <div className="divide-y divide-line">
          {outreachRows.map((lead) => (
            <div key={lead.id} className="space-y-2 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div><p className="font-medium">{lead.lead_name}</p><p className="text-xs text-muted">{[lead.contact_name, lead.phone, lead.email].filter(Boolean).join(' · ') || 'No contact details'}</p></div>
                <Badge tone={lead.lead_status === 'converted' ? 'green' : lead.lead_status === 'interested' ? 'gold' : 'neutral'}>{String(lead.lead_status).replace(/_/g, ' ')}</Badge>
              </div>
              <p className="text-xs text-muted">{formatDate(lead.created_at)} · {lead.channel} · {lead.direction}{lead.source ? ' · ' + lead.source : ''}</p>
              {lead.subject ? <p className="text-sm font-medium">{lead.subject}</p> : null}
              {lead.message_summary ? <p className="text-sm text-muted">{lead.message_summary}</p> : null}
              <p className="text-xs text-muted">Outcome: {String(lead.outcome || 'not recorded').replace(/_/g, ' ')} · Last contact: {formatDate(lead.contacted_at)} · Follow-up: {formatDate(lead.next_follow_up_at)}</p>
              {lead.live_client_id ? <p className="text-xs text-success">Converted to live client</p> : null}
            </div>
          ))}
        </div> : <p className="p-4 text-sm text-muted">No outreach leads recorded.</p>}
      </Card>

      <Card className="mb-5">
        <CardHeader title="Website activity log" subtitle="Read-only audit trail of recorded actions performed by this staff member." />
        {activityLogs?.length ? <div className="divide-y divide-line">
          {activityLogs.map((log) => (
            <div key={log.id} className="flex flex-wrap items-start justify-between gap-3 p-4">
              <div className="min-w-0"><p className="text-sm font-medium">{String(log.action).replace(/_/g, ' ')} · {String(log.entity_type).replace(/_/g, ' ')}</p><p className="mt-1 break-all text-xs text-muted">{log.entity_id || 'General activity'}{log.details ? ' · ' + JSON.stringify(log.details) : ''}</p></div>
              <p className="whitespace-nowrap text-xs text-muted">{formatDate(log.created_at)}</p>
            </div>
          ))}
        </div> : <p className="p-4 text-sm text-muted">No website activity has been recorded yet.</p>}
      </Card>

      <Card className="mb-5">
        <CardHeader title="Bank details" subtitle="Private payout information — founder access only." />
        {bank ? (
          <div className="grid gap-4 p-4 sm:grid-cols-3">
            <div><p className="text-xs text-muted">Bank name</p><p className="mt-1 font-semibold">{bank.bank_name}</p></div>
            <div><p className="text-xs text-muted">Account name</p><p className="mt-1 font-semibold">{bank.account_name}</p></div>
            <div><p className="text-xs text-muted">Account number</p><p className="mt-1 font-semibold tabular-nums">{bank.account_number}</p></div>
            <p className="text-xs text-muted sm:col-span-3">Last updated {formatDate(bank.updated_at)}</p>
          </div>
        ) : <p className="p-4 text-sm text-muted">This staff member has not submitted bank details yet.</p>}
      </Card>
      <Card>
        <CardHeader title="Commission history" subtitle="Amounts are based on the existing commission ledger." />
        {error ? <p className="p-4 text-sm text-danger">Could not load commission history: {error.message}</p> : rows.length ? (
          <div className="divide-y divide-line">
            {rows.map((entry) => (
              <div key={entry.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div><p className="text-sm font-medium">{entry.client_name || 'Client'} · {entry.deal_title}</p><p className="mt-1 text-xs text-muted">{formatDate(entry.created_at)}{entry.payout_reference ? ' · Ref: '+entry.payout_reference : ''}</p></div>
                <div className="text-right"><p className="font-semibold tabular-nums">{formatNGN(entry.commission_amount)}</p><Badge tone={entry.status === 'paid' ? 'green' : entry.status === 'approved' ? 'gold' : entry.status === 'void' ? 'red' : 'neutral'}>{entry.status}</Badge></div>
              </div>
            ))}
          </div>
        ) : <p className="p-4 text-sm text-muted">No commission entries yet.</p>}
      </Card>
    </>
  );
}
