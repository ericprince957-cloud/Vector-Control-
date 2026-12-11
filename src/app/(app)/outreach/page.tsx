import type { Metadata } from 'next';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { requireProfile } from '@/lib/auth';
import { formatDate } from '@/lib/utils';
import { Card, CardHeader, Table, TH, TD, EmptyState, ErrorState, LinkButton } from '@/components/ui';
import { PageHeader } from '@/components/page-header';
import { InkSummary } from '@/components/home-widgets';
import { FilterBar } from '@/components/filter-bar';
import { Pagination } from '@/components/pagination';
import { LeadDialog } from '@/components/forms';
import { CsvImportDialog } from '@/components/csv-import';
import { ContactPills } from '@/components/contact-pills';
import { LeadStatusSelect } from '@/components/status-select';
import { ConversionRequestDialog } from '@/components/conversion-request-dialog';
import { saveOutreach, updateLeadStatus, convertLead, importLeadsCSV, requestLeadConversion } from '@/actions/outreach';
import { contactLinks } from '@/lib/contact';
import { LEAD_STATUSES, OUTREACH_CHANNELS, label } from '@/lib/constants';
import { PAGE_SIZE, pageParam, rangeFor, safeSearch, one } from '@/lib/ui-helpers';

export const metadata: Metadata = { title: 'Outreach', description: 'People you message, and who has and has not been contacted.' };
export const dynamic = 'force-dynamic';

type SP = { q?: string; status?: string; channel?: string; staff?: string; page?: string };

export default async function OutreachPage({ searchParams }: { searchParams: Promise<SP> }) {
  const profile = await requireProfile();
  const sp = await searchParams;
  const supabase = await createClient();
  const page = pageParam(sp.page);
  const [from, to] = rangeFor(page);
  const q = safeSearch(sp.q);
  const isStaff = profile.role === 'staff';
  const nowIso = new Date().toISOString();

  let query = supabase
    .from('outreach_activities')
    .select('id, lead_name, contact_name, phone, email, whatsapp_link, email_link, telegram_link, prefilled_message, source, channel, subject, message_summary, outcome, lead_status, contacted_at, next_follow_up_at, live_client_id, created_by, creator:profiles!outreach_activities_created_by_fkey(full_name)', { count: 'exact' })
    .order('created_at', { ascending: false });
  if (q) query = query.or(`lead_name.ilike.%${q}%,contact_name.ilike.%${q}%,email.ilike.%${q}%,phone.ilike.%${q}%`);
  if (sp.status === 'not_messaged') query = query.eq('lead_status', 'new');
  else if (sp.status === 'messaged') query = query.neq('lead_status', 'new');
  else if (sp.status && (LEAD_STATUSES as readonly string[]).includes(sp.status)) query = query.eq('lead_status', sp.status);
  if ((OUTREACH_CHANNELS as readonly string[]).includes(sp.channel ?? '')) query = query.eq('channel', sp.channel!);
  if (sp.staff) query = query.eq('created_by', sp.staff);

  const head = (status?: string) => {
    let c = supabase.from('outreach_activities').select('id', { count: 'exact', head: true });
    if (status) c = c.eq('lead_status', status);
    return c;
  };
  const [{ data: records, count, error }, { data: staffList }, { count: total }, { count: notMessaged }, { count: converted }, { count: interested }, { data: conversionRequests }] = await Promise.all([
    query.range(from, to),
    supabase.from('profiles').select('id, full_name, email').eq('is_active', true),
    head(), head('new'), head('converted'), head('interested'),
    isStaff ? supabase.from('lead_conversion_requests').select('outreach_id,status').eq('staff_id', profile.id).in('status', ['pending','approved']) : Promise.resolve({ data: [] as { outreach_id: string; status: string }[] })
  ]);

  const staff = (staffList ?? []).map((s) => ({ id: s.id, name: s.full_name || s.email }));
  const rows = records ?? [];
  const requestByLead = new Map((conversionRequests ?? []).map((request) => [request.outreach_id, request.status]));
  const filtered = Boolean(q || sp.status || sp.channel || sp.staff);

  return (
    <>
      <PageHeader eyebrow="Sales" title="Outreach" description="People you message. No price is recorded here. When someone accepts, convert them to a Live client with the agreed price.">
        <LinkButton href="/api/export?type=outreach" variant="ghost">Export CSV</LinkButton>
        <CsvImportDialog action={importLeadsCSV} />
        <LeadDialog action={saveOutreach} />
      </PageHeader>

      <InkSummary
        title="Outreach progress"
        subtitle="Who you have messaged and who is left"
        tiles={[
          { value: total ?? 0, label: 'Leads', light: true },
          { value: notMessaged ?? 0, label: 'Not messaged yet' },
          { value: interested ?? 0, label: 'Interested' },
          { value: converted ?? 0, label: 'Became clients' }
        ]}
      />

      <nav aria-label="Messaging progress" className="mb-3 flex flex-wrap gap-2">
        {[
          { key: '', label: 'All', n: total ?? 0 },
          { key: 'not_messaged', label: 'Not messaged yet', n: notMessaged ?? 0 },
          { key: 'messaged', label: 'Messaged', n: (total ?? 0) - (notMessaged ?? 0) }
        ].map((c) => {
          const active = (sp.status ?? '') === c.key;
          return (
            <Link key={c.key} href={c.key ? `/outreach?status=${c.key}` : '/outreach'} aria-current={active ? 'page' : undefined}
              className={`inline-flex min-h-8 items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${active ? 'border-nav bg-nav text-nav-fg' : 'border-line-strong bg-surface text-muted hover:text-text'}`}>
              {c.label} <span className="tabular-nums opacity-80">{c.n}</span>
            </Link>
          );
        })}
      </nav>

      <FilterBar
        basePath="/outreach"
        values={{ q: sp.q, status: sp.status, channel: sp.channel, staff: sp.staff }}
        filters={[
          { kind: 'search', name: 'q', placeholder: 'Search name, contact, email or phone…' },
          { kind: 'select', name: 'status', label: 'Status', options: [{ value: 'not_messaged', label: 'Not messaged yet' }, { value: 'messaged', label: 'Messaged (any stage)' }, ...LEAD_STATUSES.map((s) => ({ value: s, label: label(s) }))] },
          { kind: 'select', name: 'channel', label: 'Channel', options: OUTREACH_CHANNELS.map((c) => ({ value: c, label: label(c) })) },
          ...(isStaff ? [] : [{ kind: 'select' as const, name: 'staff', label: 'Added by', options: staff.map((s) => ({ value: s.id, label: s.name })) }])
        ]}
      />

      {error ? <ErrorState title="Could not load outreach" message={error.message} /> : null}

      <Card>
        {!rows.length && !error ? (
          <EmptyState
            title={filtered ? 'No leads match these filters' : 'No leads yet'}
            hint={filtered ? 'Try clearing a filter.' : 'Add your first lead or import a CSV, then use the WhatsApp and email buttons to message them.'}
          />
        ) : (
          <>
            <Table minWidth={1000}>
              <thead>
                <tr><TH>Lead</TH><TH>Message</TH><TH>Status</TH><TH>Channel</TH><TH>Last contact</TH><TH>Follow-up</TH><TH><span className="sr-only">Edit</span></TH></tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const links = contactLinks({ ...r, company_name: r.lead_name });
                  const overdue = r.next_follow_up_at && r.next_follow_up_at < nowIso && !['converted', 'not_interested'].includes(r.lead_status);
                  return (
                    <tr key={r.id}>
                      <TD>
                        <p className="font-medium">{r.lead_name}</p>
                        <p className="text-xs text-muted">{[r.contact_name, r.phone || r.email].filter(Boolean).join(' · ') || '—'}</p>
                        {r.live_client_id ? <Link href="/live-clients" className="text-[11px] text-success hover:underline">View live client</Link> : null}
                      </TD>
                      <TD><ContactPills leadId={r.id} status={r.lead_status} links={links} action={updateLeadStatus} /></TD>
                      <TD><LeadStatusSelect leadId={r.id} status={r.lead_status} action={updateLeadStatus} convertAction={convertLead} canConvert={profile.role === 'founder'} /></TD>
                      <TD className="text-xs text-muted">{label(r.channel)}{r.source ? <span className="block">{r.source}</span> : null}</TD>
                      <TD className="whitespace-nowrap text-xs">{r.lead_status === 'new' ? <span className="text-muted">Not yet</span> : formatDate(r.contacted_at)}</TD>
                      <TD className={`whitespace-nowrap text-xs ${overdue ? 'text-danger' : ''}`}>{formatDate(r.next_follow_up_at)}{overdue ? ' · overdue' : ''}</TD>
                      <TD><div className="flex flex-wrap items-center gap-2">{isStaff && r.lead_status !== 'converted' ? <ConversionRequestDialog leadId={r.id} action={requestLeadConversion} disabled={requestByLead.get(r.id) === 'pending'} /> : null}{r.lead_status === 'converted' ? null : <LeadDialog action={saveOutreach} lead={{ ...r, outcome: r.outcome }} />}</div></TD>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
            <Pagination basePath="/outreach" page={page} pageSize={PAGE_SIZE} total={count ?? rows.length} params={{ q: sp.q, status: sp.status, channel: sp.channel, staff: sp.staff }} />
          </>
        )}
      </Card>
    </>
  );
}
