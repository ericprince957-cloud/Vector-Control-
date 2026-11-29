import type { Metadata } from 'next';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { requireProfile } from '@/lib/auth';
import { formatNGN, formatDate } from '@/lib/utils';
import { Card, Badge, EmptyState, ErrorState, StatCard, Button } from '@/components/ui';
import { PageHeader } from '@/components/page-header';
import { ActionForm } from '@/components/action-form';
import { DealDialog } from '@/components/forms';
import { DealStageControl } from '@/components/deal-controls';
import { deleteDeal, saveDeal, updateDealStatus } from '@/actions/deals';
import { startProjectFromDeal } from '@/actions/projects';
import { label } from '@/lib/constants';
import { dealTone, one } from '@/lib/ui-helpers';

export const metadata: Metadata = { title: 'Deals', description: 'Sales pipeline and deal approvals.' };
export const dynamic = 'force-dynamic';

const STAGES = ['draft', 'proposal_sent', 'negotiation', 'won', 'lost', 'cancelled'] as const;

export default async function DealsPage() {
  const profile = await requireProfile();
  const isFounder = profile.role === 'founder';
  const supabase = await createClient();

  const [{ data: deals, error }, { data: liveClientRows }, { data: staffList }, { data: projects }] = await Promise.all([
    supabase
      .from('deals')
      .select('id, title, status, deal_value, expected_close_date, won_at, live_client_id, assigned_to, prospect:live_clients(company_name:client_name), assigned:profiles!deals_assigned_to_fkey(full_name)')
      .order('created_at', { ascending: false }),
    supabase.from('live_clients').select('id, client_name').eq('is_active', true).order('client_name'),
    supabase.from('profiles').select('id, full_name, email').eq('is_active', true),
    supabase.from('projects').select('id, deal_id').not('deal_id', 'is', null)
  ]);

  const staff = (staffList ?? []).map((s) => ({ id: s.id, name: s.full_name || s.email }));
  const clientOptions = (liveClientRows ?? []).map((c) => ({ id: c.id, name: c.client_name }));
  const list = deals ?? [];
  const projectByDeal = new Map((projects ?? []).filter((p) => p.deal_id).map((p) => [p.deal_id as string, p.id]));
  const sum = (status: string) => list.filter((d) => d.status === status).reduce((s, d) => s + Number(d.deal_value), 0);
  const openValue = sum('draft') + sum('proposal_sent') + sum('negotiation');
  const decided = list.filter((d) => d.status === 'won' || d.status === 'lost').length;
  const winRate = decided ? (list.filter((d) => d.status === 'won').length / decided) * 100 : 0;

  return (
    <>
      <PageHeader
        title="Deals"
        description={isFounder ? 'Manage agreed client deals. Start a project only when delivery work actually begins.' : 'Submit deal drafts and record client responses. The founder approves pricing and starts delivery projects.'}
      >
        <DealDialog action={saveDeal} clients={clientOptions} staff={staff} isFounder={isFounder} />
      </PageHeader>

      {error ? <ErrorState title="Could not load deals" message={error.message} /> : null}

      <section className="mb-4 flex flex-wrap gap-3">
        <StatCard label="Open pipeline value" value={formatNGN(openValue)} tone="gold" hint="Expected — not revenue until paid" />
        <StatCard label="Won value" value={formatNGN(sum('won'))} tone="green" />
        <StatCard label="Lost value" value={formatNGN(sum('lost'))} tone="red" />
        <StatCard label="Win rate" value={`${winRate.toFixed(0)}%`} hint="Won ÷ (won + lost)" />
      </section>

      <div className="pb-3">
        <div className="flex flex-wrap items-start gap-3">
          {STAGES.map((stage) => {
            const stageDeals = list.filter((d) => d.status === stage);
            return (
              <section key={stage} aria-label={`${label(stage)} deals`} className="min-w-0 flex-[1_1_17.5rem] max-w-full">
                <div className="mb-2 flex items-center justify-between px-1">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">{label(stage)}</h2>
                  <Badge tone={dealTone[stage]}>{stageDeals.length}</Badge>
                </div>
                <p className="mb-2 px-1 text-xs tabular-nums text-muted">{formatNGN(stageDeals.reduce((s, d) => s + Number(d.deal_value), 0))}</p>
                <div className="space-y-2">
                  {stageDeals.length === 0 ? (
                    <Card className="border-dashed"><EmptyState title="No deals" /></Card>
                  ) : stageDeals.map((d) => (
                    <Card key={d.id} className="p-3">
                      <Link href={`/deals/${d.id}`} className="block text-sm font-medium hover:text-gold">{d.title}</Link>
                      <p className="text-xs text-muted">{one(d.prospect as { company_name: string } | { company_name: string }[] | null)?.company_name ?? '—'}</p>
                      <p className="mt-2 text-sm tabular-nums text-gold">{formatNGN(d.deal_value)}</p>
                      <p className="text-[11px] text-muted">
                        {one(d.assigned as { full_name: string } | { full_name: string }[] | null)?.full_name ?? 'Unassigned'} · close {formatDate(d.expected_close_date)}
                      </p>
                      {isFounder ? <ActionForm action={deleteDeal} className="mt-2" confirm={{ title: 'Permanently delete this deal?', description: 'Linked project references and payment ledger links will be detached. Financial transactions remain in the ledger. This cannot be undone.', confirmLabel: 'Delete deal' }}><input type="hidden" name="id" value={d.id} /><Button type="submit" variant="danger" size="sm" className="w-full">Delete deal</Button></ActionForm> : null}
                      <div className="mt-3">
                        <DealStageControl action={updateDealStatus} dealId={d.id} status={d.status} isFounder={isFounder} compact />
                      </div>
                      {isFounder && d.status === 'won' ? (
                        <div className="mt-2">
                          {projectByDeal.has(d.id) ? (
                            <Link href={`/projects/${projectByDeal.get(d.id)}`} className="text-xs font-medium text-success hover:underline">Open project</Link>
                          ) : (
                            <ActionForm action={startProjectFromDeal}>
                              <input type="hidden" name="deal_id" value={d.id} />
                              <Button type="submit" variant="primary" size="sm" className="w-full">Start project</Button>
                            </ActionForm>
                          )}
                        </div>
                      ) : null}
                    </Card>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </>
  );
}
