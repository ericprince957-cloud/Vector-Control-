import { Users, UserCheck, UserRound, Clock3, ShieldCheck } from 'lucide-react';
import { requireFounder } from '@/lib/auth';
import { createTrustAdminClient, isTrustAdminConfigured } from '@/lib/trust/admin';

export const dynamic = 'force-dynamic';

type TrustUser = {
  id: string;
  email?: string;
  created_at: string;
  last_sign_in_at?: string | null;
  email_confirmed_at?: string | null;
};

export default async function VectorTrustUsersPage() {
  await requireFounder();

  if (!isTrustAdminConfigured()) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-gold"><ShieldCheck size={14} /> Founder workspace</p>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Users</h1>
        <section className="rounded-lg border border-gold/30 bg-surface p-5">
          <h2 className="font-semibold">Secure connection required</h2>
          <p className="mt-2 text-sm leading-6 text-muted">The Vector Trust user directory will appear once the server-side Supabase connection is configured.</p>
        </section>
      </div>
    );
  }

  const supabase = createTrustAdminClient();
  const allUsers: TrustUser[] = [];
  const perPage = 1000;
  let page = 1;

  // Supabase Auth Admin returns a page of users. Continue until the final page
  // so the headline figure is the real total, not just the first page size.
  while (true) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage });
    if (error) throw new Error('Unable to load Vector Trust users. Please refresh and try again.');
    const batch = (data.users ?? []) as TrustUser[];
    allUsers.push(...batch);
    if (batch.length < perPage) break;
    page += 1;
  }

  const users = allUsers.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  const confirmed = users.filter((user) => Boolean(user.email_confirmed_at)).length;
  const unconfirmed = users.length - confirmed;
  const date = (value?: string) => value ? new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium' }).format(new Date(value)) : '—';

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-gold"><Users size={14} /> Founder workspace</p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Users</h1>
          <p className="mt-1 text-sm text-muted">Registered accounts across the Vector Trust platform.</p>
        </div>
        <span className="rounded-md border border-line bg-surface px-3 py-2 text-[11px] text-muted">Live account data</span>
      </div>

      <section className="rounded-md border border-line bg-surface p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-md border border-gold/30 bg-gold/10 text-gold"><Users size={20} /></span>
          <div>
            <p className="text-xs text-muted">Total registered users</p>
            <p className="text-3xl font-semibold tabular-nums">{users.length.toLocaleString('en-NG')}</p>
          </div>
        </div>
        <p className="mt-3 text-xs text-muted">Counts user accounts in Vector Trust authentication, not verification requests or verified subjects.</p>
      </section>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-md border border-line bg-surface p-4">
          <div className="flex items-center gap-2 text-muted"><UserCheck size={16} /><span className="text-xs">Email confirmed</span></div>
          <p className="mt-3 text-2xl font-semibold tabular-nums">{confirmed.toLocaleString('en-NG')}</p>
        </div>
        <div className="rounded-md border border-line bg-surface p-4">
          <div className="flex items-center gap-2 text-muted"><Clock3 size={16} /><span className="text-xs">Awaiting email confirmation</span></div>
          <p className="mt-3 text-2xl font-semibold tabular-nums">{unconfirmed.toLocaleString('en-NG')}</p>
        </div>
      </div>

      <section className="overflow-hidden rounded-md border border-line bg-surface">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <div><h2 className="text-sm font-semibold">Registered accounts</h2><p className="text-xs text-muted">Newest accounts appear first</p></div>
          <span className="text-xs text-muted">{users.length.toLocaleString('en-NG')} total</span>
        </div>
        {!users.length ? (
          <div className="px-5 py-12 text-center">
            <UserRound size={22} className="mx-auto text-muted" />
            <p className="mt-3 text-sm font-medium">No registered users yet</p>
            <p className="mt-1 text-xs text-muted">New Vector Trust accounts will appear here.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead className="bg-surface-2 text-[10px] uppercase tracking-wider text-muted">
                <tr><th className="px-4 py-3 font-semibold">Account</th><th className="px-4 py-3 font-semibold">Joined</th><th className="px-4 py-3 font-semibold">Email status</th><th className="px-4 py-3 font-semibold">Last sign in</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {users.map((user) => (
                  <tr key={user.id} className="hover:bg-surface-2/60">
                    <td className="px-4 py-3"><p className="font-medium text-text">{user.email || 'No email address'}</p><p className="mt-1 font-mono text-[10px] text-muted">{user.id.slice(0, 8)}…</p></td>
                    <td className="px-4 py-3 text-muted">{date(user.created_at)}</td>
                    <td className="px-4 py-3"><span className={user.email_confirmed_at ? 'rounded border border-emerald-500/30 px-2 py-1 text-emerald-500' : 'rounded border border-amber-500/30 px-2 py-1 text-amber-500'}>{user.email_confirmed_at ? 'Confirmed' : 'Pending'}</span></td>
                    <td className="px-4 py-3 text-muted">{date(user.last_sign_in_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
