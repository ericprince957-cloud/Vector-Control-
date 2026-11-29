import type { Metadata } from 'next';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { requireFinanceAccess } from '@/lib/auth';
import { formatNGN, formatDate } from '@/lib/utils';
import { Card, CardHeader, Table, TH, TD, Badge, EmptyState, ErrorState, LinkButton } from '@/components/ui';
import { PageHeader } from '@/components/page-header';
import { InkSummary } from '@/components/home-widgets';
import { FilterBar } from '@/components/filter-bar';
import { Pagination } from '@/components/pagination';
import { PAYMENT_STATUSES, label } from '@/lib/constants';
import { PAGE_SIZE, pageParam, rangeFor, dateParam, one, paymentTone, safeSearch } from '@/lib/ui-helpers';

export const metadata: Metadata = { title: 'Payments & expenses', description: 'Every payment, refund, completed project and expense in one ledger.' };
export const dynamic = 'force-dynamic';

type SP = { type?: string; status?: string; q?: string; from?: string; to?: string; page?: string };
type Rel<T> = T | T[] | null;

type Kind = 'payment' | 'refund' | 'earning' | 'expense';
type Entry = {
  key: string; date: string; kind: Kind; title: string; sub: string; href?: string;
  amount: number; status?: string; method?: string; counts: boolean;
};

const KIND_LABEL: Record<Kind, string> = { payment: 'Payment received', refund: 'Refund', earning: 'Project completed', expense: 'Expense' };
const KIND_TONE: Record<Kind, 'green' | 'red' | 'gold' | 'amber'> = { payment: 'green', refund: 'red', earning: 'gold', expense: 'amber' };

/**
 * Money ledger: every payment, refund, completed-project credit and expense in one list.
 * Balance rule (single source: business_balance view): completed project value - expenses.
 * Client payments are shown as history and are marked "no" under "In balance".
 */
export default async function FinancePage({ searchParams }: { searchParams: Promise<SP> }) {
  await requireFinanceAccess();
  const sp = await searchParams;
  const supabase = await createClient();
  const page = pageParam(sp.page);
  const dFrom = dateParam(sp.from);
  const dTo = dateParam(sp.to);
  const q = safeSearch(sp.q)?.toLowerCase();
  const type = ['payment', 'refund', 'earning', 'expense'].includes(sp.type ?? '') ? (sp.type as Kind) : '';
  const status = (PAYMENT_STATUSES as readonly string[]).includes(sp.status ?? '') ? sp.status! : '';

  const [paymentsRes, expensesRes, projectsRes, balanceRes, summaryRes] = await Promise.all([
    supabase.from('payments').select('id, client_name, amount, status, transaction_type, payment_method, payment_reference, paid_at, created_at, deal_id, project_id, deal:deals(title), project:projects(project_name)').order('paid_at', { ascending: false }).limit(2000),
    supabase.from('expenses').select('id, title, category, amount, expense_date, vendor').order('expense_date', { ascending: false }).limit(2000),
    supabase.from('projects').select('id, project_name, client_name, contract_value, completed_at').eq('status', 'completed').limit(2000),
    supabase.from('business_balance').select('balance, completed_project_value, total_expenses, month_earned, month_expenses').maybeSingle(),
    supabase.from('deal_financial_summary').select('deal_id, title, deal_value, net_received, outstanding_balance, deal_status').eq('deal_status', 'won').gt('outstanding_balance', 0).order('outstanding_balance', { ascending: false })
  ]);

  const error = paymentsRes.error ?? expensesRes.error ?? projectsRes.error;
  const entries: Entry[] = [
    ...(paymentsRes.data ?? []).map((p): Entry => {
      const deal = one(p.deal as Rel<{ title: string }>);
      const project = one(p.project as Rel<{ project_name: string }>);
      return {
        key: 'p' + p.id, date: p.paid_at ?? p.created_at, kind: p.transaction_type === 'refund' ? 'refund' : 'payment',
        title: p.client_name || 'Direct client', sub: [deal?.title, project?.project_name, p.payment_reference].filter(Boolean).join(' · '),
        href: p.project_id ? `/projects/${p.project_id}` : p.deal_id ? `/deals/${p.deal_id}` : undefined,
        amount: Number(p.amount), status: p.status, method: p.payment_method, counts: false
      };
    }),
    ...(projectsRes.data ?? []).map((pr): Entry => ({
      key: 'c' + pr.id, date: pr.completed_at ?? '', kind: 'earning', title: pr.project_name, sub: pr.client_name,
      href: `/projects/${pr.id}`, amount: Number(pr.contract_value ?? 0), counts: true
    })),
    ...(expensesRes.data ?? []).map((e): Entry => ({
      key: 'e' + e.id, date: e.expense_date, kind: 'expense', title: e.title, sub: [e.category, e.vendor].filter(Boolean).join(' · '),
      href: '/expenses', amount: Number(e.amount), counts: true
    }))
  ];

  const inRange = (d: string) => (!dFrom || d >= dFrom) && (!dTo || d <= dTo + 'T23:59:59');
  const visible = entries
    .filter((e) => (!type || e.kind === type) && (!status || e.status === status) && inRange(e.date))
    .filter((e) => !q || `${e.title} ${e.sub}`.toLowerCase().includes(q))
    .sort((a, b) => b.date.localeCompare(a.date));
  const total = visible.length;
  const rows = visible.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const filtered = Boolean(type || status || q || dFrom || dTo);

  const bal = (balanceRes.data ?? {}) as Record<string, number>;
  const outstanding = summaryRes.data ?? [];
  const received = entries.filter((e) => e.kind === 'payment' && e.status === 'successful').reduce((t, e) => t + e.amount, 0)
    - entries.filter((e) => e.kind === 'refund' && e.status === 'successful').reduce((t, e) => t + e.amount, 0);
  const pending = entries.filter((e) => e.kind === 'payment' && e.status === 'pending').reduce((t, e) => t + e.amount, 0);

  return (
    <>
      <PageHeader eyebrow="Finance" title="Payments & expenses" description="Every payment, refund, completed project and expense in one ledger. Your balance is completed project value minus expenses.">
        <LinkButton href="/expenses" variant="ghost">Add expense</LinkButton>
        <LinkButton href="/api/export?type=payments" variant="ghost">Export payments</LinkButton>
      </PageHeader>

      <InkSummary
        title="Money overview"
        subtitle="Balance = completed projects − expenses. Client payments are history and do not change it."
        tiles={[
          { value: formatNGN(bal.balance ?? 0), label: 'Balance', light: true },
          { value: formatNGN(bal.completed_project_value ?? 0), label: 'Earned (completed projects)' },
          { value: formatNGN(bal.total_expenses ?? 0), label: 'Expenses' },
          { value: formatNGN(received), label: `Payments received${pending ? ` · ${formatNGN(pending)} pending` : ''}` }
        ]}
      />

      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-[2_1_38rem]">
          <FilterBar
            basePath="/finance"
            values={{ q: sp.q, type: sp.type, status: sp.status, from: sp.from, to: sp.to }}
            filters={[
              { kind: 'search', name: 'q', placeholder: 'Search client, project, vendor or reference…' },
              { kind: 'select', name: 'type', label: 'Type', options: (Object.keys(KIND_LABEL) as Kind[]).map((k) => ({ value: k, label: KIND_LABEL[k] })) },
              { kind: 'select', name: 'status', label: 'Payment status', options: PAYMENT_STATUSES.map((s) => ({ value: s, label: label(s) })) },
              { kind: 'date', name: 'from', label: 'From' },
              { kind: 'date', name: 'to', label: 'To' }
            ]}
          />
          {error ? <ErrorState title="Could not load the ledger" message={error.message} /> : null}
          <Card>
            <CardHeader title="Ledger" subtitle={`${total} entries`} />
            {!rows.length && !error ? (
              <EmptyState title={filtered ? 'Nothing matches these filters' : 'No money recorded yet'} hint={filtered ? undefined : 'Payments, completed projects and expenses will appear here.'} />
            ) : (
              <>
                <Table minWidth={880}>
                  <thead><tr><TH>Date</TH><TH>Type</TH><TH>Description</TH><TH>Amount</TH><TH>Method / status</TH><TH>In balance</TH></tr></thead>
                  <tbody>
                    {rows.map((e) => {
                      const out = e.kind === 'expense' || e.kind === 'refund';
                      return (
                        <tr key={e.key}>
                          <TD className="whitespace-nowrap text-xs">{formatDate(e.date)}</TD>
                          <TD><Badge tone={KIND_TONE[e.kind]}>{KIND_LABEL[e.kind]}</Badge></TD>
                          <TD>
                            {e.href ? <Link href={e.href} className="hover:text-gold">{e.title}</Link> : e.title}
                            {e.sub ? <p className="text-xs text-muted">{e.sub}</p> : null}
                          </TD>
                          <TD className={`whitespace-nowrap tabular-nums ${out ? 'text-danger' : ''}`}>{out ? '−' : ''}{formatNGN(e.amount)}</TD>
                          <TD className="text-xs text-muted">
                            {e.status ? <Badge tone={paymentTone[e.status]}>{e.status}</Badge> : null}
                            {e.method ? <span className="ml-1">{label(e.method)}</span> : null}
                          </TD>
                          <TD className={`text-xs ${e.counts ? 'font-medium text-success' : 'text-muted'}`}>{e.counts ? (e.kind === 'expense' ? 'Yes (subtracts)' : 'Yes (adds)') : 'No · history'}</TD>
                        </tr>
                      );
                    })}
                  </tbody>
                </Table>
                <Pagination basePath="/finance" page={page} pageSize={PAGE_SIZE} total={total} params={{ q: sp.q, type: sp.type, status: sp.status, from: sp.from, to: sp.to }} />
              </>
            )}
          </Card>
        </div>

        <Card className="h-fit min-w-0 flex-[1_1_17rem]">
          <CardHeader title="Outstanding balances" subtitle="Won deals with money still owed" />
          {!outstanding.length ? <EmptyState title="No outstanding balances" /> : (
            <ul>
              {outstanding.map((d) => (
                <li key={d.deal_id} className="border-b border-line/60 last:border-0">
                  <Link href={`/deals/${d.deal_id}`} className="block px-4 py-3 text-sm hover:bg-surface-2">
                    <span className="flex items-center justify-between gap-3">
                      <span className="truncate">{d.title}</span>
                      <span className="shrink-0 tabular-nums text-gold">{formatNGN(d.outstanding_balance)}</span>
                    </span>
                    <span className="text-[11px] text-muted">{formatNGN(d.net_received)} of {formatNGN(d.deal_value)} received</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
