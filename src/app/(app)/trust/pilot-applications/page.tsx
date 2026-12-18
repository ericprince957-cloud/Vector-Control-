import type { Metadata } from 'next';
import { requireFounder } from '@/lib/auth';
import { createTrustAdminClient, isTrustAdminConfigured } from '@/lib/trust/admin';
import { reviewTestifyPilotApplication, resendTestifyPilotAccess } from '@/actions/testify-pilot';
import { ArrowUpRight, ClipboardCheck, Clock3, Mail, MapPin, Phone, UserRound, Users, KeyRound } from 'lucide-react';

export const metadata: Metadata = { title: 'Pilot applications | Vector Control', description: 'Review TESTIFY ONE Founding Pilot applications.' };
export const dynamic = 'force-dynamic';

type PilotApplication = {
  id: string;
  name: string;
  business: string;
  category: string;
  city: string;
  email: string;
  phone: string;
  link: string | null;
  why: string;
  status: 'pending' | 'approved' | 'rejected';
  review_note: string | null;
  reviewed_by_name: string | null;
  reviewed_at: string | null;
  created_at: string;
};

const date = (value: string) => new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));

export default async function TestifyPilotApplicationsPage({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  await requireFounder();
  const { result } = await searchParams;
  const notices: Record<string, { text: string; tone: string }> = {
    'approved-access-sent': { text: 'Application approved. A secure pilot account activation/sign-in link was emailed to the applicant.', tone: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600' },
    'approved-access-failed': { text: 'Application approved, but the secure account link could not be sent. Use Send access link below after checking Resend and Supabase Auth configuration.', tone: 'border-amber-500/40 bg-amber-500/10 text-amber-600' },
    'access-resent': { text: 'A fresh one-time pilot account link was emailed successfully.', tone: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600' },
    'access-resend-failed': { text: 'The pilot account link could not be sent. Check Resend and Supabase Auth configuration, then try again.', tone: 'border-amber-500/40 bg-amber-500/10 text-amber-600' },
    'not-approved': { text: 'Only approved pilot applicants can receive account access links.', tone: 'border-danger/40 bg-danger/10 text-danger' },
    'rejected-email-sent': { text: 'Application rejected. The applicant has been emailed.', tone: 'border-line bg-surface-2 text-text' },
    'rejected-email-failed': { text: 'Application rejected, but the applicant email could not be sent. Contact them manually and check Resend.', tone: 'border-amber-500/40 bg-amber-500/10 text-amber-600' },
    'already-reviewed': { text: 'This application has already been reviewed or no longer exists. Refresh the list.', tone: 'border-amber-500/40 bg-amber-500/10 text-amber-600' },
    'save-failed': { text: 'The decision could not be saved. No approval email was sent. Please try again.', tone: 'border-danger/40 bg-danger/10 text-danger' },
    'reason-required': { text: 'Add a reason before rejecting this application.', tone: 'border-amber-500/40 bg-amber-500/10 text-amber-600' },
    'note-too-long': { text: 'The review note is too long.', tone: 'border-amber-500/40 bg-amber-500/10 text-amber-600' },
    invalid: { text: 'The submitted decision was invalid. Refresh and try again.', tone: 'border-danger/40 bg-danger/10 text-danger' }
  };

  if (!isTrustAdminConfigured()) {
    return <div className="space-y-3"><h1 className="text-2xl font-semibold">Pilot applications</h1><p className="text-sm text-muted">Connect the private TESTIFY ONE backend to load applications.</p></div>;
  }

  const supabase = createTrustAdminClient();
  const { data, error } = await supabase.from('pilot_applications')
    .select('id,name,business,category,city,email,phone,link,why,status,review_note,reviewed_by_name,reviewed_at,created_at')
    .order('created_at', { ascending: false }).limit(200);
  const applications = (data || []) as PilotApplication[];
  const pending = applications.filter((item) => item.status === 'pending').length;
  const approved = applications.filter((item) => item.status === 'approved').length;
  const rejected = applications.filter((item) => item.status === 'rejected').length;

  return (
    <div className="space-y-6">
      {result && notices[result] ? <div role="status" className={`rounded-md border px-4 py-3 text-sm ${notices[result].tone}`}>{notices[result].text}</div> : null}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-gold"><Users size={14} /> TESTIFY ONE · Founder workspace</p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Founding Pilot applications</h1>
          <p className="mt-1 text-sm text-muted">Review people and businesses applying to join the TESTIFY ONE pilot.</p>
        </div>
        <span className="rounded border border-line bg-surface px-3 py-2 text-xs text-muted">{applications.length} applications loaded</span>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: 'Awaiting decision', value: pending, icon: Clock3 },
          { label: 'Approved', value: approved, icon: ClipboardCheck },
          { label: 'Rejected', value: rejected, icon: UserRound }
        ].map((item) => (
          <section key={item.label} className="rounded-md border border-line bg-surface p-4">
            <div className="flex items-center justify-between"><span className="text-xs text-muted">{item.label}</span><item.icon size={16} className="text-gold" /></div>
            <p className="mt-3 text-2xl font-semibold tabular-nums">{item.value}</p>
          </section>
        ))}
      </div>

      <section className="overflow-hidden rounded-md border border-line bg-surface">
        <div className="border-b border-line px-4 py-3"><h2 className="text-sm font-semibold">Applications</h2><p className="mt-1 text-xs text-muted">Newest applications appear first. Decisions and account links are restricted to the founder account.</p></div>
        {error ? <p className="p-5 text-sm text-danger">Unable to load applications: {error.message}</p> : !applications.length ? (
          <div className="px-5 py-14 text-center"><Users size={24} className="mx-auto text-muted" /><p className="mt-3 text-sm font-medium">No pilot applications yet</p><p className="mt-1 text-xs text-muted">New applications submitted at testifyone.com.ng/pilot will appear here.</p></div>
        ) : (
          <div className="divide-y divide-line">
            {applications.map((item) => {
              const safeLink = item.link && /^https?:\/\//i.test(item.link) ? item.link : null;
              return (
                <article key={item.id} className="space-y-4 p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold">{item.business}</h3>
                      <p className="mt-1 text-sm text-muted">{item.name} · {item.category}</p>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-muted"><MapPin size={12} /> {item.city}</p>
                    </div>
                    <span className={item.status === 'pending' ? 'rounded border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-[10px] font-medium text-amber-500' : item.status === 'approved' ? 'rounded border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-[10px] font-medium text-emerald-500' : 'rounded border border-danger/40 bg-danger/10 px-2.5 py-1.5 text-[10px] font-medium text-danger'}>{item.status}</span>
                  </div>

                  <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs">
                    <a className="inline-flex items-center gap-1.5 text-gold hover:underline" href={`mailto:${item.email}`}><Mail size={13} /> {item.email}</a>
                    <a className="inline-flex items-center gap-1.5 text-gold hover:underline" href={`tel:${item.phone.replace(/[^+\d]/g, '')}`}><Phone size={13} /> {item.phone}</a>
                    {safeLink ? <a className="inline-flex items-center gap-1.5 text-gold hover:underline" href={safeLink} target="_blank" rel="noreferrer">View online page <ArrowUpRight size={12} /></a> : null}
                  </div>

                  <details className="rounded border border-line bg-surface-2/50">
                    <summary className="cursor-pointer px-3 py-2.5 text-xs font-medium">Read application and review details</summary>
                    <div className="space-y-3 border-t border-line px-3 py-3">
                      <div><p className="text-[10px] uppercase tracking-wider text-muted">Why they want to join</p><p className="mt-1 whitespace-pre-wrap text-sm leading-6">{item.why}</p></div>
                      <p className="text-[10px] text-muted">Applied {date(item.created_at)}</p>
                      {item.review_note ? <div><p className="text-[10px] uppercase tracking-wider text-muted">Decision note</p><p className="mt-1 whitespace-pre-wrap text-sm">{item.review_note}</p><p className="mt-1 text-[10px] text-muted">Reviewed by {item.reviewed_by_name || 'Founder'}{item.reviewed_at ? ` · ${date(item.reviewed_at)}` : ''}</p></div> : null}
                    </div>
                  </details>

                  {item.status === 'pending' ? (
                    <div className="grid gap-3 rounded-md border border-line bg-surface-2/40 p-3 sm:grid-cols-2">
                      <form action={reviewTestifyPilotApplication} className="flex flex-col gap-2">
                        <input type="hidden" name="id" value={item.id} />
                        <input type="hidden" name="status" value="approved" />
                        <p className="text-xs font-medium">Approve this pilot applicant</p>
                        <textarea name="note" rows={2} maxLength={1500} placeholder="Optional internal note" className="w-full rounded border border-line bg-surface px-3 py-2 text-xs text-text outline-none focus:border-gold" />
                        <button type="submit" className="rounded bg-gold px-4 py-2.5 text-xs font-semibold text-black hover:bg-gold-light">Approve & send account link</button>
                      </form>
                      <form action={reviewTestifyPilotApplication} className="flex flex-col gap-2">
                        <input type="hidden" name="id" value={item.id} />
                        <input type="hidden" name="status" value="rejected" />
                        <p className="text-xs font-medium">Reject this application</p>
                        <textarea required name="note" rows={2} maxLength={1500} placeholder="Reason for rejection (required)" className="w-full rounded border border-line bg-surface px-3 py-2 text-xs text-text outline-none focus:border-gold" />
                        <button type="submit" className="rounded border border-danger/40 px-4 py-2.5 text-xs font-semibold text-danger hover:bg-danger/10">Reject application</button>
                      </form>
                    </div>
                  ) : item.status === 'approved' ? (
                    <form action={resendTestifyPilotAccess} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-emerald-500/30 bg-emerald-500/5 p-3">
                      <input type="hidden" name="id" value={item.id} />
                      <div className="flex items-center gap-2 text-xs"><KeyRound size={15} className="text-emerald-600" /><span>Approved pilot · send or resend secure account access</span></div>
                      <button type="submit" className="rounded border border-line bg-surface px-4 py-2.5 text-xs font-semibold hover:border-gold">Send access link</button>
                    </form>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </section>
      <p className="text-[11px] leading-5 text-muted">Approving a pilot application grants programme access only. It does not approve any identity, business or document verification request. Access links are one-time links generated by Supabase Auth.</p>
    </div>
  );
}
