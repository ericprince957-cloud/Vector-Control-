import Link from 'next/link';
import { ArrowUpRight, Filter, ShieldCheck } from 'lucide-react';
import { requireFounder } from '@/lib/auth';
import { createTrustAdminClient, isTrustAdminConfigured } from '@/lib/trust/admin';

export default async function VectorTrustRequestsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireFounder();
  const params = await searchParams;
  const statusFilter = params.status || 'all';

  if (!isTrustAdminConfigured()) {
    return <div className="space-y-4"><h1 className="text-2xl font-semibold">Verification requests</h1><p className="text-sm text-muted">Connect the private Vector Trust backend to load requests.</p></div>;
  }

  const supabase = createTrustAdminClient();
  let query = supabase.from('verification_requests').select('id,reference_code,verification_type,status,submitted_at,created_at,verification_subjects(subject_name,state,lga,locality)').order('created_at', { ascending: false });
  if (statusFilter !== 'all') query = query.eq('status', statusFilter);
  const { data, error } = await query;
  const requests = (data || []) as any[];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-gold"><ShieldCheck size={14} /> Vector Trust</p><h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Verification requests</h1><p className="mt-1 text-sm text-muted">Review applicant details and submitted evidence before making a decision.</p></div><span className="rounded border border-line bg-surface px-3 py-2 text-xs text-muted">{requests.length} records</span></div>
      <div className="flex flex-wrap items-center gap-2 rounded-md border border-line bg-surface p-3"><Filter size={14} className="text-muted" /><span className="mr-1 text-xs text-muted">Status</span>{['all','submitted','under_review','additional_information_required','verified','rejected'].map((status) => <Link key={status} href={status === 'all' ? '/trust/requests' : `/trust/requests?status=${status}`} className={`rounded border px-3 py-1.5 text-[11px] capitalize transition-colors ${statusFilter === status ? 'border-gold/50 bg-gold/10 text-gold' : 'border-line text-muted hover:text-text'}`}>{status.replaceAll('_',' ')}</Link>)}</div>
      <section className="overflow-hidden rounded-md border border-line bg-surface">
        {error ? <p className="p-5 text-sm text-danger">Unable to load requests: {error.message}</p> : !requests.length ? <div className="px-5 py-12 text-center"><ShieldCheck size={24} className="mx-auto text-muted" /><p className="mt-3 text-sm font-medium">No requests in this view</p><p className="mt-1 text-xs text-muted">Try another status filter.</p></div> : (
          <div className="divide-y divide-line">
            {requests.map((item) => {
              const subject = Array.isArray(item.verification_subjects) ? item.verification_subjects[0] : item.verification_subjects;
              const location = [subject?.locality, subject?.lga, subject?.state].filter(Boolean).join(', ');
              return <Link key={item.id} href={`/trust/requests/${item.id}`} className="flex flex-wrap items-center justify-between gap-4 px-4 py-4 transition-colors hover:bg-surface-2 sm:px-5"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="text-sm font-semibold">{subject?.subject_name || 'Unnamed subject'}</p><span className="rounded border border-line px-2 py-0.5 text-[10px] capitalize text-muted">{item.verification_type}</span></div><p className="mt-1 text-xs text-muted">{item.reference_code}{location ? ` · ${location}` : ''}</p><p className="mt-1 text-[10px] text-muted">{item.submitted_at ? new Date(item.submitted_at).toLocaleString('en-NG') : 'Draft / not submitted'}</p></div><div className="flex items-center gap-3"><span className="rounded border border-line px-2.5 py-1.5 text-[10px] capitalize text-muted">{item.status.replaceAll('_',' ')}</span><ArrowUpRight size={15} className="text-gold" /></div></Link>;
            })}
          </div>
        )}
      </section>
    </div>
  );
}
