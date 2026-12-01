import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  Database,
  LockKeyhole,
  MessageCircle,
  PlugZap,
  ShieldCheck,
  Smartphone
} from 'lucide-react';
import { requireProfile } from '@/lib/auth';
import { PageHeader } from '@/components/page-header';

export const metadata: Metadata = {
  title: 'WhatsApp Inbox',
  description: 'Connect the official Vector Codes WhatsApp Business number to Vector Control.'
};

export const dynamic = 'force-dynamic';

const steps = [
  {
    number: '01',
    title: 'Create the Meta Business Portfolio',
    description: 'Create the Vector Codes business portfolio and complete the account checks.',
    href: 'https://business.facebook.com/',
    link: 'Open Meta Business Suite'
  },
  {
    number: '02',
    title: 'Register as a Meta Developer',
    description: 'Enable developer access using the same Facebook account.',
    href: 'https://developers.facebook.com/',
    link: 'Open Meta for Developers'
  },
  {
    number: '03',
    title: 'Verify number eligibility',
    description: 'Confirm that the existing +234 WhatsApp Business number supports Coexistence before connecting it.',
    href: 'https://developers.facebook.com/docs/whatsapp/cloud-api/',
    link: 'Read Cloud API documentation'
  }
];

export default async function WhatsAppPage() {
  await requireProfile();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Communications"
        title="WhatsApp Inbox"
        description="Manage Vector Codes customer conversations from inside Vector Control."
      />

      <section className="overflow-hidden rounded-2xl border border-line bg-surface">
        <div className="flex flex-col gap-5 border-b border-line p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#25D366]/10 text-[#25D366]">
              <MessageCircle size={25} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold">Vector Codes WhatsApp Business</h2>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-warn/30 bg-warn/10 px-2.5 py-1 text-[11px] font-medium text-warn">
                  <span className="h-1.5 w-1.5 rounded-full bg-warn" />
                  Not connected
                </span>
              </div>
              <p className="mt-1 text-sm text-muted">Existing Nigerian business number · Mobile app must remain usable</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-2 self-start rounded-full border border-line px-3 py-2 text-xs text-muted sm:self-center">
            <LockKeyhole size={14} /> Setup required
          </span>
        </div>

        <div className="grid gap-0 lg:grid-cols-[1.15fr_.85fr]">
          <div className="space-y-5 p-5 sm:p-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">Inbox preview</p>
              <h3 className="mt-2 text-lg font-semibold">Your conversations will appear here</h3>
              <p className="mt-1 max-w-xl text-sm leading-6 text-muted">
                Once the official WhatsApp connection is approved, incoming messages, replies and delivery updates can be synchronised here and matched to your existing leads.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {[
                { label: 'Conversations', value: '—' },
                { label: 'Unread messages', value: '—' },
                { label: 'Linked leads', value: '—' }
              ].map((item) => (
                <div key={item.label} className="rounded-xl border border-line bg-surface-2 p-4">
                  <p className="text-2xl font-semibold tabular-nums">{item.value}</p>
                  <p className="mt-1 text-xs text-muted">{item.label}</p>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-dashed border-line-strong bg-surface-2/60 p-5 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-surface text-muted">
                <MessageCircle size={20} />
              </div>
              <p className="mt-3 text-sm font-medium">No WhatsApp conversations yet</p>
              <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-muted">
                This inbox will show real messages after the number is connected. No sample conversations or fake message history are displayed.
              </p>
            </div>
          </div>

          <aside className="border-t border-line bg-surface-2/50 p-5 sm:p-6 lg:border-l lg:border-t-0">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">Connection requirements</p>
            <div className="mt-4 space-y-4">
              <div className="flex gap-3">
                <Smartphone size={18} className="mt-0.5 shrink-0 text-muted" />
                <div>
                  <p className="text-sm font-medium">Keep the current WhatsApp Business app</p>
                  <p className="mt-1 text-xs leading-5 text-muted">We&apos;ll check Coexistence eligibility before onboarding. Do not migrate or disconnect the number yet.</p>
                </div>
              </div>
              <div className="flex gap-3">
                <ShieldCheck size={18} className="mt-0.5 shrink-0 text-muted" />
                <div>
                  <p className="text-sm font-medium">Official Meta connection</p>
                  <p className="mt-1 text-xs leading-5 text-muted">Messages will use Meta&apos;s supported WhatsApp Business Platform, not browser automation.</p>
                </div>
              </div>
              <div className="flex gap-3">
                <Database size={18} className="mt-0.5 shrink-0 text-muted" />
                <div>
                  <p className="text-sm font-medium">Secure message storage</p>
                  <p className="mt-1 text-xs leading-5 text-muted">Supabase will store conversations and lead links after the schema and access policies are implemented.</p>
                </div>
              </div>
              <div className="flex gap-3">
                <PlugZap size={18} className="mt-0.5 shrink-0 text-muted" />
                <div>
                  <p className="text-sm font-medium">Webhook connection</p>
                  <p className="mt-1 text-xs leading-5 text-muted">Verified server endpoints will receive messages and delivery/read status events.</p>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-base font-semibold">Setup checklist</h2>
          <p className="mt-1 text-sm text-muted">Complete these account steps before we activate live messaging.</p>
        </div>
        <div className="grid gap-3 lg:grid-cols-3">
          {steps.map((step) => (
            <article key={step.number} className="rounded-2xl border border-line bg-surface p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold tracking-widest text-muted">{step.number}</span>
                <Clock3 size={16} className="text-muted" />
              </div>
              <h3 className="mt-4 text-sm font-semibold">{step.title}</h3>
              <p className="mt-2 min-h-12 text-xs leading-5 text-muted">{step.description}</p>
              <Link href={step.href} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-gold hover:underline">
                {step.link} <ArrowUpRight size={13} />
              </Link>
            </article>
          ))}
        </div>
      </section>

      <div className="flex items-start gap-3 rounded-xl border border-success/20 bg-success/5 p-4">
        <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-success" />
        <div>
          <p className="text-sm font-medium">Safe setup mode is active</p>
          <p className="mt-1 text-xs leading-5 text-muted">
            This page does not send messages or request WhatsApp credentials. Live messaging remains disabled until Meta onboarding, number eligibility, database policies and webhook verification are completed.
          </p>
        </div>
      </div>
    </div>
  );
}
