import Link from 'next/link';
import { Bell, CheckCircle2, Circle, ListChecks, Plus, ArrowUpRight } from 'lucide-react';
import { formatNGN, formatDate } from '@/lib/utils';
import { Card, CardHeader, EmptyState, Badge } from '@/components/ui';
import { MonthlyBars, DonutChart } from '@/components/charts';
import { RealtimeDashboardSync } from '@/components/realtime-dashboard-sync';
import { Ring, MiniRing, InkTile } from '@/components/home-widgets';
import { FunnelRing, type FunnelSegment } from '@/components/funnel-ring';
import { label } from '@/lib/constants';
import { paymentTone, leadTone, projectTone } from '@/lib/ui-helpers';
import type { ReactNode } from 'react';

export type CCData = {
  firstName: string;
  dateText: string;
  roleLabel: string;
  balance: number;
  staffOverview: { id: string; name: string; active: boolean; outreach: number; deals: number; won: number; tasks: number; completedTasks: number; activity: number }[];
  counts: { activeDeals: number; liveClients: number; staff: number; staffPending: number; staffHref: string | null; projectsTotal: number; projectsActive: number; projectsDone: number; prospects: number; won: number; openTasks: number };
  conversion: number;
  monthly: { month: string; revenue: number; completed?: number; expenses: number; revenueCount?: number; completedCount?: number; expenseCount?: number }[];
  pipeline: { name: string; value: number }[];
  alerts: { key: string; text: string; href: string; tone: 'red' | 'amber' }[];
  tasks: { id: string; title: string; due_at: string | null; priority: string }[];
  projects: { id: string; project_name: string; client_name: string; status: string; done: number; total: number; pct: number | null }[];
  payments: { id: string; name: string; amount: number; status: string; refund: boolean; paid_at: string }[];
  prospects: { id: string; company_name: string; status: string; created_at: string }[];
  activity: { id: string; title: string; meta: string }[];
  activityTitle: string;
  deadlines: { key: string; when: string; title: string; kind: string; href: string; late: boolean }[];
};

function Section({ title, action, children }: { title: string; action?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-3 mt-8 flex items-end justify-between">
      <h2 className="text-[17px] font-semibold tracking-tight">{title}</h2>
      {action}
    </div>
  );
}

export function CommandCenterView({ d }: { d: CCData }) {
  const nowIso = new Date().toISOString();
  const hasChart = d.monthly.some((m) => m.revenue || m.completed || m.expenses);
  const countOf = (...st: string[]) => d.prospects.filter((p) => st.includes(p.status)).length;
  const funnel: FunnelSegment[] = [
    { key: 'new', label: 'Not messaged yet', value: countOf('new'), color: 'var(--color-line-strong)' },
    { key: 'messaged', label: 'Messaged', value: countOf('contacted', 'responded', 'on_hold', 'not_interested'), color: 'var(--color-muted)' },
    { key: 'interested', label: 'Interested', value: countOf('interested'), color: 'var(--color-info)' },
    { key: 'converted', label: 'Became clients', value: countOf('converted'), color: 'var(--color-gold)' }
  ];
  return (
    <>
      <div className="mb-6">
        <p className="vc-eyebrow mb-1">{d.roleLabel}</p>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1 className="text-[30px] font-semibold leading-tight tracking-tight">Hi, {d.firstName}!</h1>
          <div><p className="text-sm text-muted">{d.dateText}</p><RealtimeDashboardSync /></div>
        </div>
      </div>

      <div className="vc-enter grid gap-4 lg:grid-cols-12">
        {/* Overall information (ink card) */}
        <section aria-label="Overall information" className="vc-ink p-5 lg:col-span-5">
          <div className="flex items-start justify-between">
            <h2 className="text-base font-semibold">Overall information</h2>
            <Link href="/finance" aria-label="Open finance" className="rounded-full bg-white/10 p-1.5 hover:bg-white/20"><ArrowUpRight size={14} aria-hidden /></Link>
          </div>
          <div className="mt-5 flex flex-wrap items-end gap-x-8 gap-y-3">
            <div>
              <p className="vc-num text-[34px] font-semibold leading-none">{d.counts.activeDeals}</p>
              <p className="vc-muted mt-1 text-[11px]">active deals</p>
            </div>
            <div>
              <p className="vc-num text-[34px] font-semibold leading-none">{d.counts.liveClients}</p>
              <p className="vc-muted mt-1 text-[11px]">live clients</p>
            </div>
            {(() => {
              const inner = (
                <>
                  <p className="vc-num text-[34px] font-semibold leading-none">{d.counts.staff}</p>
                  <p className="vc-muted mt-1 flex items-center gap-1 text-[11px]">
                    {d.counts.staff === 1 ? 'staff member' : 'staff'}
                    {d.counts.staffPending ? <span> · {d.counts.staffPending} awaiting invite</span> : null}
                    {d.counts.staffHref ? <ArrowUpRight size={11} aria-hidden /> : null}
                  </p>
                </>
              );
              return d.counts.staffHref
                ? <Link href={d.counts.staffHref} aria-label={`${d.counts.staff} staff. Open the team page`} className="rounded-xl transition-colors hover:bg-white/10 -m-2 p-2">{inner}</Link>
                : <div>{inner}</div>;
            })()}
            <div className="ml-auto text-right">
              <p className="vc-muted text-[11px]">Available balance</p>
              <p className="vc-num text-lg font-semibold">{formatNGN(d.balance)}</p>
            </div>
          </div>
          <div className="mt-5 h-[3px] w-14 rounded-full bg-white" aria-hidden />
          <div className="mt-4 flex gap-3">
            <InkTile light value={d.counts.projectsTotal} label="Projects" />
            <InkTile value={d.counts.projectsActive} label="In progress" />
            <InkTile value={d.counts.projectsDone} label="Completed" />
          </div>
        </section>

        {/* Earnings chart */}
        <Card className="min-w-0 p-5 lg:col-span-4">
          <div className="flex items-start justify-between">
            <h2 className="text-base font-semibold">Money movement</h2>
            <span className="vc-eyebrow">Last 6 months</span>
          </div>
          <p className="mt-1 text-xs text-muted">Deal receipts, completed project value and expenses</p>
          <div className="mt-3">{hasChart ? <MonthlyBars data={d.monthly} height={190} revenueName="Received / earned" /> : <p className="flex h-[190px] items-center justify-center text-sm text-muted">No money movement yet</p>}</div>
        </Card>

        {/* Conversion ring */}
        <Card className="flex flex-col p-5 lg:col-span-3">
          <h2 className="text-base font-semibold">Conversion</h2>
          <div className="mt-3 flex flex-1 items-center gap-4">
            <ul className="flex-1 space-y-2 text-xs text-muted">
              {funnel.map((f) => (
                <li key={f.key} className="flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ background: f.color }} />{f.label} <b className="ml-auto text-text">{f.value}</b></li>
              ))}
              <li className="flex items-center gap-2 border-t border-line pt-2">Total leads <b className="ml-auto text-text">{d.counts.prospects}</b></li>
            </ul>
            <FunnelRing segments={funnel} total={d.counts.prospects} centre={d.conversion} sub="became clients" size={112} stroke={12} />
          </div>
          <div className="mt-4 flex gap-2">
            <Link href="/reports" className="inline-flex h-10 flex-1 items-center justify-center rounded-full border border-line-strong text-xs font-semibold hover:border-text">Open reports</Link>
          </div>
        </Card>
      </div>

      {d.roleLabel.startsWith('Founder') ? (
        <section className="mt-8">
          <Section title="Team activity" action={<Link href="/staff" className="text-xs text-muted hover:text-text">Manage staff ›</Link>} />
          <Card className="min-w-0 overflow-hidden">
            <CardHeader title="Staff leaderboard" subtitle="Ranked by recorded outreach, assigned deals and task activity. This reflects saved records, not online presence." />
            {d.staffOverview.length === 0 ? <EmptyState title="No staff accounts found" /> : (
              <div className="divide-y divide-line">
                {d.staffOverview.slice(0, 8).map((member, index) => (
                  <Link
                    key={member.id}
                    href={`/staff/${member.id}`}
                    aria-label={`Open ${member.name}'s staff profile`}
                    className="group flex flex-wrap items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold sm:px-5"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-2 text-xs font-semibold text-muted">{index + 1}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold group-hover:text-gold">{member.name}</p>
                      <p className="mt-0.5 text-[11px] text-muted">{member.outreach} outreach · {member.deals} deals ({member.won} won) · {member.completedTasks}/{member.tasks} tasks completed</p>
                    </div>
                    <Badge tone={member.active ? 'green' : 'neutral'}>{member.active ? 'Active' : 'Inactive'}</Badge>
                    <span className="w-16 shrink-0 text-right text-sm font-semibold tabular-nums">{member.activity} <span className="block text-[10px] font-normal text-muted">records</span></span>
                    <ArrowUpRight size={14} className="shrink-0 text-muted transition-colors group-hover:text-gold" aria-hidden />
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </section>
      ) : null}

      <div className="vc-enter mt-4 grid gap-4 lg:grid-cols-12">
        {/* Needs attention as a checklist */}
        <Card className="min-w-0 p-5 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Needs attention</h2>
            <Badge tone={d.alerts.length ? 'amber' : 'green'}>{d.alerts.length || 'Clear'}</Badge>
          </div>
          {d.alerts.length === 0 ? (
            <p className="mt-4 flex items-center gap-2 text-sm text-muted"><CheckCircle2 size={16} className="text-success" aria-hidden /> Nothing needs a decision right now.</p>
          ) : (
            <ul className="mt-3 space-y-1">
              {d.alerts.map((a) => (
                <li key={a.key}>
                  <Link href={a.href} className="flex items-start gap-3 rounded-xl px-2 py-2 text-sm hover:bg-surface-2">
                    <Circle size={16} className={`mt-0.5 shrink-0 ${a.tone === 'red' ? 'text-danger' : 'text-warn'}`} aria-hidden />
                    <span>{a.text}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {d.deadlines.length ? (
            <>
              <p className="vc-eyebrow mb-1 mt-5">Upcoming</p>
              <ul>
                {d.deadlines.slice(0, 4).map((x) => (
                  <li key={x.key}>
                    <Link href={x.href} className="flex items-center justify-between gap-3 rounded-xl px-2 py-1.5 text-sm hover:bg-surface-2">
                      <span className="min-w-0 truncate">{x.title} <span className="text-[11px] text-muted">· {x.kind}</span></span>
                      <span className={`shrink-0 text-xs ${x.late ? 'text-danger' : 'text-muted'}`}>{formatDate(x.when)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </Card>

        {/* Tasks in process */}
        <section aria-label="Tasks in process" className="min-w-0 lg:col-span-8">
          <div className="mb-3 flex items-end justify-between">
            <h2 className="text-base font-semibold">Tasks in process <span className="text-muted">({d.counts.openTasks})</span></h2>
            <Link href="/tasks" className="text-xs text-muted hover:text-text">Open tasks ›</Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {d.tasks.slice(0, 2).map((t) => {
              const late = t.due_at && t.due_at < nowIso;
              return (
                <Link key={t.id} href="/tasks" className="vc-panel flex min-h-[170px] flex-col justify-between p-4 transition-colors hover:border-line-strong">
                  <div className="flex items-center justify-between">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-surface-2"><ListChecks size={17} aria-hidden /></span>
                    <Badge tone={t.priority === 'urgent' ? 'red' : t.priority === 'high' ? 'amber' : 'neutral'}>{t.priority}</Badge>
                  </div>
                  <p className="line-clamp-3 text-[15px] font-semibold leading-snug">{t.title}</p>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className={late ? 'text-danger' : 'text-muted'}>{t.due_at ? formatDate(t.due_at) : 'No due date'}</span>
                    <span className={`flex h-8 w-8 items-center justify-center rounded-full ${late ? 'bg-nav text-nav-fg' : 'bg-surface-2 text-muted'}`}><Bell size={14} aria-hidden /></span>
                  </div>
                </Link>
              );
            })}
            {d.tasks.length < 2 ? (
              <div className="vc-panel flex min-h-[170px] items-center justify-center p-4 text-center text-xs text-muted">{d.tasks.length === 0 ? 'No open tasks' : 'One open task'}</div>
            ) : null}
            <Link href="/tasks" className="vc-dash-card flex min-h-[170px] flex-col items-center justify-center gap-2 text-sm font-medium">
              <Plus size={20} aria-hidden /> Add task
            </Link>
          </div>
        </section>
      </div>

      <Section title="Last projects" action={<Link href="/projects" className="text-xs text-muted hover:text-text">View all ›</Link>}>{null}</Section>
      {d.projects.length === 0 ? (
        <Card><EmptyState title="No projects yet" hint="Projects appear here when work starts on a won deal." /></Card>
      ) : (
        <div className="vc-enter grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {d.projects.slice(0, 3).map((p) => (
            <Link key={p.id} href={`/projects/${p.id}`} className="vc-ink block p-4 transition-transform hover:-translate-y-0.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-semibold">{p.project_name}</p>
                  <p className="vc-muted truncate text-xs">{p.client_name}</p>
                </div>
                <MiniRing value={p.pct ?? 0} />
              </div>
              <p className="mt-4 flex items-center gap-2 text-xs"><span className="h-1.5 w-1.5 rounded-full bg-white" />{label(p.status)}</p>
              <p className="vc-muted mt-2 text-xs">{p.pct === null ? 'No tasks linked yet' : `${p.done} of ${p.total} tasks done`}</p>
            </Link>
          ))}
        </div>
      )}

      <Section title="Activity & money">{null}</Section>
      <div className="vc-enter grid gap-4 lg:grid-cols-3">
        <Card className="min-w-0 overflow-hidden">
          <CardHeader title="Recent transactions" action={<Link href="/finance" className="text-xs text-muted hover:text-text">View all</Link>} />
          {d.payments.length === 0 ? <EmptyState title="No payments recorded" /> : (
            <ul>
              {d.payments.slice(0, 6).map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 border-b border-line/60 px-4 py-2.5 text-sm last:border-0">
                  <span className="min-w-0"><span className="block truncate">{p.name}</span><span className="text-[11px] text-muted">{formatDate(p.paid_at)}</span></span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <span className={`vc-num ${p.refund ? 'text-danger' : ''}`}>{p.refund ? '−' : ''}{formatNGN(p.amount)}</span>
                    <Badge tone={paymentTone[p.status]}>{p.status}</Badge>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="min-w-0 overflow-hidden">
          <CardHeader title="Recent leads" action={<Link href="/outreach" className="text-xs text-muted hover:text-text">View all</Link>} />
          {d.prospects.length === 0 ? <EmptyState title="No leads yet" hint="Add your first lead from the Outreach page." /> : (
            <ul>
              {d.prospects.slice(0, 6).map((p) => (
                <li key={p.id} className="border-b border-line/60 last:border-0">
                  <Link href="/outreach" className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm hover:bg-surface-2">
                    <span className="min-w-0"><span className="block truncate">{p.company_name}</span><span className="text-[11px] text-muted">{formatDate(p.created_at)}</span></span>
                    <Badge tone={leadTone[p.status]}>{label(p.status)}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="min-w-0 overflow-hidden">
          <CardHeader title={d.activityTitle} />
          {d.activity.length === 0 ? <EmptyState title="No activity recorded yet" /> : (
            <ul>
              {d.activity.map((a) => (
                <li key={a.id} className="border-b border-line/60 px-4 py-2.5 text-sm last:border-0">
                  <p className="capitalize">{a.title}</p>
                  <p className="text-[11px] text-muted">{a.meta}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="vc-enter mt-4">
        <Card className="min-w-0 overflow-hidden">
          <CardHeader title="Sales pipeline" subtitle="Deals by stage" />
          <div className="p-4"><DonutChart data={d.pipeline} height={220} /></div>
        </Card>
      </div>
    </>
  );
}
