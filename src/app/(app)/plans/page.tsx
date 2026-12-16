import type { Metadata } from 'next';
import { requireFounder } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { createCompanyPlan } from '@/actions/company-plans';
import { PageHeader } from '@/components/page-header';
import { Card, Badge, EmptyState, Button } from '@/components/ui';
import { formatNGN, formatDate } from '@/lib/utils';

export const metadata: Metadata = { title: 'Company plans', description: 'Strategic plans and funding milestones for Vector Codes.' };
export const dynamic = 'force-dynamic';

type CompanyPlan = {
  id: string;
  title: string;
  description: string;
  category: string;
  status: 'planned' | 'in_progress' | 'blocked' | 'completed' | 'paused';
  funding_target: number | null;
  target_date: string | null;
  created_at: string;
};

const statusLabel: Record<CompanyPlan['status'], string> = {
  planned: 'Planned', in_progress: 'In progress', blocked: 'Blocked', completed: 'Completed', paused: 'Paused'
};

export default async function PlansPage() {
  await requireFounder();
  const supabase = await createClient();
  const { data, error } = await supabase.from('company_plans').select('*').order('created_at', { ascending: false });
  const plans = (data ?? []) as CompanyPlan[];

  return (
    <div className="space-y-6">
      <PageHeader title="Company plans" description="A founder-only space for Vector Codes goals, product roadmaps and funding milestones." />
      {error ? <Card className="p-4 text-sm text-red-600">Plans could not be loaded: {error.message}. Apply the company_plans database migration first.</Card> : null}
      <Card className="p-5">
        <h2 className="text-base font-semibold">Add a plan</h2>
        <p className="mt-1 text-sm text-muted">Record a new company goal, project or funding milestone.</p>
        <form action={createCompanyPlan} className="mt-4 grid gap-3 md:grid-cols-2">
          <label className="grid gap-1 text-sm font-medium">Plan title<input name="title" required maxLength={140} placeholder="e.g. Launch a new Vector Codes product" className="w-full rounded-[12px] border border-line-strong bg-surface-2 px-3.5 py-2 text-sm text-text placeholder:text-muted/60 focus:border-gold/70 focus:outline-none min-h-10" /></label>
          <label className="grid gap-1 text-sm font-medium">Category<input name="category" maxLength={60} defaultValue="Company" className="w-full rounded-[12px] border border-line-strong bg-surface-2 px-3.5 py-2 text-sm text-text placeholder:text-muted/60 focus:border-gold/70 focus:outline-none min-h-10" /></label>
          <label className="grid gap-1 text-sm font-medium md:col-span-2">Description<textarea name="description" rows={3} maxLength={2000} placeholder="What do we want to achieve?" className="w-full rounded-[12px] border border-line-strong bg-surface-2 px-3.5 py-2 text-sm text-text placeholder:text-muted/60 focus:border-gold/70 focus:outline-none min-h-10" /></label>
          <label className="grid gap-1 text-sm font-medium">Status<select name="status" defaultValue="planned" className="w-full rounded-[12px] border border-line-strong bg-surface-2 px-3.5 py-2 text-sm text-text placeholder:text-muted/60 focus:border-gold/70 focus:outline-none min-h-10"><option value="planned">Planned</option><option value="in_progress">In progress</option><option value="blocked">Blocked</option><option value="completed">Completed</option><option value="paused">Paused</option></select></label>
          <label className="grid gap-1 text-sm font-medium">Funding target (NGN, optional)<input name="funding_target" type="number" min="0" step="0.01" placeholder="400000" className="w-full rounded-[12px] border border-line-strong bg-surface-2 px-3.5 py-2 text-sm text-text placeholder:text-muted/60 focus:border-gold/70 focus:outline-none min-h-10" /></label>
          <label className="grid gap-1 text-sm font-medium">Target date (optional)<input name="target_date" type="date" className="w-full rounded-[12px] border border-line-strong bg-surface-2 px-3.5 py-2 text-sm text-text placeholder:text-muted/60 focus:border-gold/70 focus:outline-none min-h-10" /></label>
          <div className="flex items-end"><Button type="submit" className="w-full md:w-auto">Add plan</Button></div>
        </form>
      </Card>
      <div className="space-y-3">
        <div className="flex items-center justify-between"><h2 className="text-lg font-semibold">All plans</h2><span className="text-sm text-muted">{plans.length} total</span></div>
        {plans.length === 0 ? <EmptyState title="No plans yet" hint="Add the first company plan using the form above." /> : plans.map((plan) => (
          <Card key={plan.id} className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide text-muted">{plan.category}</p><h3 className="mt-1 text-base font-semibold">{plan.title}</h3></div>
              <Badge tone={plan.status === 'completed' ? 'green' : plan.status === 'blocked' ? 'red' : plan.status === 'in_progress' ? 'blue' : 'gray'}>{statusLabel[plan.status]}</Badge>
            </div>
            {plan.description ? <p className="mt-3 whitespace-pre-wrap text-sm text-muted">{plan.description}</p> : null}
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-xs text-muted">
              {plan.funding_target !== null ? <span>Funding milestone: <strong className="text-text">{formatNGN(plan.funding_target)}</strong></span> : null}
              {plan.target_date ? <span>Target date: {formatDate(plan.target_date)}</span> : null}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
