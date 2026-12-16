import type { Metadata } from 'next';
import Link from 'next/link';
import { PlansBanner } from '@/components/plans-banner';
import { createClient } from '@/lib/supabase/server';
import { requireProfile } from '@/lib/auth';
import { formatNGN, formatDate, monthKey } from '@/lib/utils';
import { Card, CardHeader, StatCard, EmptyState, Badge, ErrorState } from '@/components/ui';
import { PageHeader } from '@/components/page-header';
import { StaffHome } from './staff-home';
import { CommandCenterView, type CCData } from './command-center-view';
import { MonthlyBars, TrendLine, DonutChart } from '@/components/charts';
import { label } from '@/lib/constants';
import { netAmount, one, paymentTone, leadTone, projectTone } from '@/lib/ui-helpers';

export const metadata: Metadata = { title: 'Overview', description: 'Executive overview of Vector Codes operations.' };
export const dynamic = 'force-dynamic';

type FinancialOverview = {
  total_net_revenue: number;
  total_expenses: number;
  net_operating_result: number;
  outstanding_balance: number;
};

function greeting() {
  const h = Number(new Date().toLocaleString('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Africa/Lagos' }));
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

type Deadline = { key: string; when: string; title: string; kind: string; href: string };

export default async function OverviewPage() {
  const profile = await requireProfile();
  if (profile.role === 'staff') return <StaffHome profile={profile} />;
  const canViewFinance = true; // staff are handled by StaffHome above
  const isFounder = profile.role === 'founder';
  const supabase = await createClient();

  const empty = Promise.resolve({ data: null as null, error: null });
  const [commRes, finRes, prospectsRes, dealsRes, paymentsRes, expensesRes, tasksRes, projectsRes, liveClientsRes, activityRes, balanceRes, teamRes] = await Promise.all([
    isFounder ? supabase.from('commission_entries').select('id', { count: 'exact', head: true }).eq('status', 'pending') : empty,
    canViewFinance ? supabase.from('financial_overview').select('*').maybeSingle() : empty,
    supabase.from('outreach_activities').select('id, company_name:lead_name, status:lead_status, next_follow_up_at, created_at, created_by').order('created_at', { ascending: false }),
    supabase.from('deals').select('id, title, status, deal_value, amount_paid, currency, live_client_id, expected_close_date, updated_at, assigned_to, prospect:live_clients(company_name:client_name)'),
    canViewFinance
      ? supabase.from('payments').select('id, amount, status, transaction_type, paid_at, client_name, deal:deals(title)').order('paid_at', { ascending: false })
      : empty,
    canViewFinance ? supabase.from('expenses').select('amount, expense_date') : empty,
    supabase.from('tasks').select('id, title, status, priority, due_at, project_id, assigned_to'),
    supabase.from('projects').select('id, project_name, client_name, live_client_id, deal_id, currency, status, due_date, contract_value, completed_at'),
    supabase.from('live_clients').select('id', { count: 'exact', head: true }).eq('is_active', true),
    isFounder
      ? supabase.from('audit_logs').select('id, action, entity_type, created_at, actor:profiles!audit_logs_actor_id_fkey(full_name)').order('created_at', { ascending: false }).limit(8)
      : supabase.from('outreach_activities').select('id, channel, outcome, contacted_at, lead_name').order('contacted_at', { ascending: false }).limit(8),
    // Single source of truth: completed project value - expenses (see migration 0023).
    supabase.from('business_balance' as never).select('balance').maybeSingle(),
    // Team headcount (founder/admin can read all profiles; RLS decides).
    supabase.from('profiles').select('id, role, is_active, full_name, email').neq('role', 'founder')
  ]);

  const loadError = [prospectsRes.error, dealsRes.error, tasksRes.error, projectsRes.error].find(Boolean);

  const fin = (finRes.data ?? null) as FinancialOverview | null;
  const prospects = prospectsRes.data ?? [];
  const deals = dealsRes.data ?? [];
  const payments = (paymentsRes.data ?? []) as unknown as {
    id: string; amount: number; status: string; transaction_type: string; paid_at: string; client_name: string | null; deal: { title: string } | { title: string }[] | null;
  }[];
  const expenses = (expensesRes.data ?? []) as { amount: number; expense_date: string }[];
  const tasks = tasksRes.data ?? [];
  const projects = projectsRes.data ?? [];
  const liveClientCount = liveClientsRes.count ?? 0;
  const team = teamRes.data ?? [];
  const staffCount = team.filter((m) => m.role === 'staff' && m.is_active).length;
  const staffPending = team.filter((m) => !m.is_active).length;
  const staffOverview = team.filter((m) => m.role === 'staff').map((member) => {
    const outreachCount = prospects.filter((item) => (item as { created_by?: string }).created_by === member.id).length;
    const dealRows = deals.filter((item) => (item as { assigned_to?: string | null }).assigned_to === member.id);
    const taskRows = tasks.filter((item) => (item as { assigned_to?: string | null }).assigned_to === member.id);
    const completedTasks = taskRows.filter((item) => item.status === 'done' || item.status === 'completed').length;
    return { id: member.id, name: member.full_name || member.email || 'Staff member', active: member.is_active, outreach: outreachCount, deals: dealRows.length, won: dealRows.filter((item) => item.status === 'won').length, tasks: taskRows.length, completedTasks, activity: outreachCount + dealRows.length + taskRows.length };
  }).sort((x, y) => y.activity - x.activity || x.name.localeCompare(y.name));

  const nowIso = new Date().toISOString();
  const today = nowIso.slice(0, 10);

  const wonDeals = deals.filter((d) => d.status === 'won');
  const activeDeals = deals.filter((d) => ['draft', 'proposal_sent', 'negotiation'].includes(d.status));
  const openTasks = tasks.filter((t) => t.status === 'todo' || t.status === 'in_progress');
  const activeProjects = projects.filter((p) => !['completed', 'cancelled'].includes(p.status));
  const completedProjects = projects.filter((p) => p.status === 'completed');
  const completedProjectValue = completedProjects.reduce((sum, project) => sum + Number(project.contract_value ?? 0), 0);
  const totalExpenses = expenses.reduce((sum, expense) => sum + Number(expense.amount ?? 0), 0);
  const availableBalance = Number((balanceRes.data as { balance?: number } | null)?.balance ?? completedProjectValue - totalExpenses);
  const bookedRevenue = wonDeals.reduce((s, d) => s + Number(d.deal_value), 0);
  const convertedLeads = prospects.filter((p) => p.status === 'converted').length;
  const conversionRate = prospects.length ? Math.min(100, (convertedLeads / prospects.length) * 100) : 0;

  // Last 6 months — revenue counts only successful payments, refunds netted.
  const months: string[] = [];
  const base = new Date();
  for (let i = 5; i >= 0; i--) months.push(new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() - i, 1)).toISOString().slice(0, 7));
  const monthly = months.map((m) => {
    const completedThisMonth = projects.filter((p) => p.status === 'completed' && p.completed_at && monthKey(p.completed_at) === m);
    const dealPaymentsThisMonth = deals.filter((d) => Number(d.amount_paid ?? 0) > 0 && monthKey((d as { updated_at?: string }).updated_at ?? '') === m
      && !projects.some((p) => p.status === 'completed' && p.live_client_id === d.live_client_id && p.currency === d.currency && Number(p.contract_value) === Number(d.deal_value)));
    const expensesThisMonth = expenses.filter((e) => monthKey(e.expense_date) === m);
    return {
      month: new Date(m + '-01').toLocaleDateString('en', { month: 'short' }),
      revenue: dealPaymentsThisMonth.reduce((sum, deal) => sum + Number(deal.amount_paid ?? 0), 0),
      completed: completedThisMonth.reduce((sum, project) => sum + Number(project.contract_value ?? 0), 0),
      expenses: expensesThisMonth.reduce((sum, expense) => sum + Number(expense.amount), 0),
      revenueCount: dealPaymentsThisMonth.length,
      completedCount: completedThisMonth.length,
      expenseCount: expensesThisMonth.length,
      prospects: prospects.filter((p) => monthKey(p.created_at) === m).length
    };
  });

  const pipeline = ['draft', 'proposal_sent', 'negotiation', 'won', 'lost'].map((s) => ({ name: label(s), value: deals.filter((d) => d.status === s).length }));

  // Delivery progress derives from linked tasks (done ÷ total) — there is no milestone table.
  const progress = activeProjects.slice(0, 6).map((p) => {
    const linked = tasks.filter((t) => t.project_id === p.id && t.status !== 'cancelled');
    const done = linked.filter((t) => t.status === 'done').length;
    return { ...p, total: linked.length, done, pct: linked.length ? Math.round((done / linked.length) * 100) : null };
  });

  // Upcoming deadlines (next 14 days, plus anything overdue).
  const horizon = new Date(Date.now() + 14 * 864e5).toISOString();
  const deadlines: Deadline[] = [
    ...openTasks.filter((t) => t.due_at && t.due_at <= horizon).map((t) => ({ key: 't' + t.id, when: t.due_at!, title: t.title, kind: 'Task', href: '/tasks' })),
    ...activeProjects.filter((p) => p.due_date && p.due_date <= horizon.slice(0, 10)).map((p) => ({ key: 'p' + p.id, when: p.due_date!, title: p.project_name, kind: 'Project', href: '/projects' })),
    ...activeDeals.filter((d) => d.expected_close_date && d.expected_close_date <= horizon.slice(0, 10)).map((d) => ({ key: 'd' + d.id, when: d.expected_close_date!, title: d.title, kind: 'Deal close', href: `/deals/${d.id}` })),
    ...prospects.filter((p) => p.next_follow_up_at && p.next_follow_up_at <= horizon && !['converted', 'not_interested'].includes(p.status)).map((p) => ({ key: 'f' + p.id, when: p.next_follow_up_at!, title: p.company_name, kind: 'Follow-up', href: "/outreach" }))
  ].sort((a, b) => a.when.localeCompare(b.when)).slice(0, 8);

  const overdueTasks = openTasks.filter((t) => t.due_at && t.due_at < nowIso);
  const overdueProjects = activeProjects.filter((p) => p.due_date && p.due_date < today);
  const pendingPayments = payments.filter((p) => p.status === 'pending');
  const failedPayments = payments.filter((p) => p.status === 'failed');
  const pendingCommissions = (commRes as { count?: number | null }).count ?? 0;
  const alerts: { key: string; text: string; href: string; tone: 'red' | 'amber' }[] = [
    ...(pendingCommissions ? [{ key: 'pc', text: `${pendingCommissions} commission${pendingCommissions > 1 ? 's' : ''} awaiting your approval`, href: '/commissions', tone: 'amber' as const }] : []),
    ...(overdueProjects.length ? [{ key: 'op', text: `${overdueProjects.length} project${overdueProjects.length > 1 ? 's' : ''} past the due date`, href: '/projects', tone: 'red' as const }] : []),
    ...(overdueTasks.length ? [{ key: 'ot', text: `${overdueTasks.length} overdue task${overdueTasks.length > 1 ? 's' : ''}`, href: '/tasks', tone: 'red' as const }] : []),
    ...(canViewFinance && (fin?.outstanding_balance ?? 0) > 0 ? [{ key: 'ob', text: `${formatNGN(fin?.outstanding_balance)} outstanding from clients`, href: '/finance', tone: 'amber' as const }] : []),
    ...(pendingPayments.length ? [{ key: 'pp', text: `${pendingPayments.length} pending payment${pendingPayments.length > 1 ? 's' : ''} (not counted as revenue)`, href: '/finance', tone: 'amber' as const }] : []),
    ...(failedPayments.length ? [{ key: 'fp', text: `${failedPayments.length} failed payment${failedPayments.length > 1 ? 's' : ''}`, href: '/finance', tone: 'red' as const }] : [])
  ];

  const activity = (activityRes.data ?? []) as unknown as Record<string, unknown>[];

  const data: CCData = {
    firstName: profile.full_name?.split(' ')[0] ?? 'there',
    dateText: new Date().toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Lagos' }),
    roleLabel: isFounder ? 'Founder · Command center' : 'Admin · Command center',
    balance: availableBalance,
    staffOverview,
    counts: {
      activeDeals: activeDeals.length, liveClients: liveClientCount, staff: staffCount, staffPending, staffHref: isFounder ? '/staff' : null, projectsTotal: projects.length,
      projectsActive: activeProjects.length, projectsDone: completedProjects.length,
      prospects: prospects.length, won: convertedLeads, openTasks: openTasks.length
    },
    conversion: conversionRate,
    monthly: monthly.map(({ month, revenue, completed, expenses: ex, revenueCount, completedCount, expenseCount }) => ({ month, revenue, completed, expenses: ex, revenueCount, completedCount, expenseCount })),
    pipeline,
    alerts,
    tasks: [...openTasks].sort((x, y) => (x.due_at ?? '9').localeCompare(y.due_at ?? '9')).map((t) => ({ id: t.id, title: t.title, due_at: t.due_at, priority: (t as { priority?: string }).priority ?? 'medium' })),
    projects: progress.map((p) => ({ id: p.id, project_name: p.project_name, client_name: p.client_name, status: p.status, done: p.done, total: p.total, pct: p.pct })),
    payments: payments.map((p) => ({ id: p.id, name: p.client_name || one(p.deal)?.title || 'Direct client', amount: p.amount, status: p.status, refund: p.transaction_type === 'refund', paid_at: p.paid_at })),
    prospects: prospects.map((p) => ({ id: p.id, company_name: p.company_name, status: p.status, created_at: p.created_at })),
    activityTitle: isFounder ? 'Recent business activity' : 'Your latest outreach',
    activity: activity.map((a) => isFounder
      ? { id: String(a.id), title: `${String(a.action).replace(/_/g, ' ')} · ${label(String(a.entity_type))}`, meta: `${one(a.actor as { full_name: string } | { full_name: string }[] | null)?.full_name ?? 'System'} · ${formatDate(String(a.created_at))}` }
      : { id: String(a.id), title: `${String(a.lead_name ?? 'Lead')} · ${label(String(a.channel))}`, meta: `${label(String(a.outcome ?? 'no_response'))} · ${formatDate(String(a.contacted_at))}` }),
    deadlines: deadlines.map((x) => ({ ...x, late: x.when < (x.when.length > 10 ? nowIso : today) }))
  };

  return (
    <>
      {loadError ? <div className="mb-6"><ErrorState title="Some figures could not be loaded" message={loadError.message} /></div> : null}
      {isFounder ? <PlansBanner /> : null}
      <CommandCenterView d={data} />
    </>
  );
}
