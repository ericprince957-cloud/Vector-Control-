import Link from 'next/link';
import { ArrowUpRight, BadgeCheck, Clock3, FileCheck2, ShieldCheck, XCircle } from 'lucide-react';
import { requireFounder } from '@/lib/auth';
import { createTrustAdminClient, isTrustAdminConfigured } from '@/lib/trust/admin';

export default async function VectorTrustOverviewPage() {
  await requireFounder();

  if (!isTrustAdminConfigured()) {
    return (
      <div className="mx-auto max-w-3xl space-y-5">
        <div>
          <p className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-gold"><ShieldCheck size={14} /> Founder workspace</p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Vector Trust</h1>
          <p className="mt-1 text-sm text-muted">Verification operations, reviews and public trust records.</p>
        </div>
        <section className="rounded-lg border border-gold/30 bg-surface p-5 sm:p-6">
          <h2 className="text-base font-semibold">Finish the secure backend connection</h2>
          <p className="mt-2 text-sm leading-6 text-muted">The workspace is installed, but its private server connection has not been completed. Add the Vector Trust service-role key to the Vector Control Vercel project as a server-only environment variable named <code className="rounded bg-surface-2 px-1.5 py-0.5 text-xs text-text">VECTOR_TRUST_SUPABASE_SERVICE_ROLE_KEY</code>.</p>
          <p className="mt-3 text-xs leading-5 text-muted">Vercel → vector-control → Settings → Environment Variables. Apply it to Production, Preview and Development, then redeploy. Never use a NEXT_PUBLIC_ prefix for this key.</p>
        </section>
      </div>
    );
  }

  const supabase = createTrustAdminClient();
  const [submitted, reviewing, verified, rejected, recent] = await Promise.all([
    supabase.from('verification_requests').select('id', { count: 'exact', head: true }).eq('status', 'submitted'),
    supabase.from('verification_requests').select('id', { count: 'exact', head: true }).in('status', ['under_review', 'additional_information_required']),
    supabase.from('verification_requests').select('id', { count: 'exact', head: true }).eq('status', 'verified'),
    supabase.from('verification_requests').select('id', { count: 'exact', head: true }).eq('status', 'rejected'),
    supabase.from('verification_requests').select('id,reference_code,verification_type,status,submitted_at,verification_subjects(subject_name)').order('created_at', { ascending: false }).limit(5)
  ]);

  const stats = [
    { label: 'Awaiting review', value: submitted.count ?? 0, icon: Clock3, href: '/trust/requests?status=submitted' },
    { label: 'In progress', value: reviewing.count ?? 0, icon: FileCheck2, href: '/trust/requests?status=under_review' },
    { label: 'Verified', value: verified.count ?? 0, icon: BadgeCheck, href: '/trust/requests?status=verified' },
    { label: 'Rejected', value: rejected.count ?? 0, icon: XCircle, href: '/trust/requests?status=rejected' }
  ];

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-gold"><ShieldCheck size={14} /> Founder workspace</p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Vector Trust</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">Review verification requests and manage the trust records issued by Vector Codes.</p>
        </div>
        <Link href="/trust/requests" className="inline-flex items-center gap-2 rounded-md bg-gold px-4 py-2.5 text-xs font-semibold text-black hover:bg-gold-light">Open review queue <ArrowUpRight size={14} /></Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((item) => (
          <Link key={item.label} href={item.href} className="group rounded-md border border-line bg-surface p-4 transition-colors hover:border-gold/50">
            <div className="flex items-center justify-between"><span className="flex h-9 w-9 items-center justify-center rounded border border-line bg-surface-2 text-gold"><item.icon size={17} /></span><ArrowUpRight size={15} className="text-muted group-hover:text-gold" /></div>
            <p className="mt-4 text-2xl font-semibold tabular-nums">{item.value}</p>
            <p className="mt-1 text-xs font-medium">{item.label}</p>
          </Link>
        ))}
      </div>

      <section className="rounded-md border border-line bg-surface">
        <div className="flex items-center justify-between border-b border-line px-4 py-3"><div><h2 className="text-sm font-semibold">Latest requests</h2><p className="text-xs text-muted">Recently submitted verification records</p></div><Link href="/trust/requests" className="text-xs text-gold hover:underline">View queue</Link></div>
        {!recent.data?.length ? <div className="px-5 py-10 text-center"><ShieldCheck size={22} className="mx-auto text-muted" /><p className="mt-3 text-sm font-medium">No requests yet</p><p className="mt-1 text-xs text-muted">New submissions will appear here.</p></div> : (
          <div className="divide-y divide-line">
            {recent.data.map((item: any) => {
              const subject = Array.isArray(item.verification_subjects) ? item.verification_subjects[0] : item.verification_subjects;
              return <Link key={item.id} href={`/trust/requests/${item.id}`} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-surface-2"><div className="min-w-0"><p className="truncate text-sm font-medium">{subject?.subject_name || 'Unnamed subject'}</p><p className="mt-1 text-[11px] text-muted">{item.reference_code} · {item.verification_type}</p></div><span className="rounded border border-line px-2 py-1 text-[10px] capitalize text-muted">{item.status.replaceAll('_', ' ')}</span></Link>;
            })}
          </div>
        )}
      </section>
      <p className="text-[11px] leading-5 text-muted">A Vector Verified badge confirms only the checks and scope recorded in the review. It is not a guarantee of absolute safety, ownership or future condition.</p>
    </div>
  );
}
