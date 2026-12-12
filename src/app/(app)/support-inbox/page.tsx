import type { Metadata } from 'next';
import { requireProfile } from '@/lib/auth';
import { getTestifySupportInbox } from '@/actions/testify-support';
import { TestifySupportInbox } from '@/components/testify-support-inbox';

export const metadata: Metadata = { title: 'TESTIFY ONE support inbox', description: 'Customer support conversations from TESTIFY ONE.' };
export const dynamic = 'force-dynamic';

export default async function TestifySupportInboxPage() {
  const profile = await requireProfile();
  if (!['founder', 'admin'].includes(profile.role)) return <div className="rounded-xl border border-line p-8 text-sm text-muted">You do not have access to this inbox.</div>;
  const conversations = await getTestifySupportInbox();
  return <>
    <div className="mb-6 flex items-start gap-3"><div className="grid size-11 place-items-center rounded-lg bg-gold/10 text-gold"><LifeBuoyIcon /></div><div><h1 className="text-2xl font-semibold">TESTIFY ONE support</h1><p className="mt-1 text-sm text-muted">Live customer conversations from the TESTIFY ONE website.</p></div></div>
    <TestifySupportInbox initial={conversations}/>
  </>;
}

function LifeBuoyIcon() { return <span aria-hidden className="text-lg">◎</span>; }
