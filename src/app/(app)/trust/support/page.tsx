import type { Metadata } from 'next';
import { requireFounder } from '@/lib/auth';
import { getTestifySupportInbox } from '@/actions/testify-support';
import { TestifySupportInbox } from '@/components/testify-support-inbox';

export const metadata: Metadata = { title: 'Customer support', description: 'TESTIFY ONE customer support conversations.' };
export const dynamic = 'force-dynamic';

export default async function TrustSupportPage() {
  await requireFounder();
  const conversations = await getTestifySupportInbox();
  return <>
    <div className="mb-6 flex items-start gap-3">
      <div className="grid size-11 place-items-center rounded-lg bg-gold/10 text-gold"><LifeBuoyMark /></div>
      <div><h1 className="text-2xl font-semibold">Customer support</h1><p className="mt-1 text-sm text-muted">Live conversations from the TESTIFY ONE website.</p></div>
    </div>
    <TestifySupportInbox initial={conversations}/>
  </>;
}
function LifeBuoyMark() { return <span aria-hidden className="text-lg">◎</span>; }
