import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckCircle2, ArrowRight, Target, ShieldCheck, Globe2 } from 'lucide-react';
import { Mission30ApplicationForm } from '@/components/mission-30-application-form';

export const metadata: Metadata = {
  title: 'Mission 30 — Join the Campaign | Vector Codes',
  description: 'Apply to participate in Vector Codes Mission 30, a Nigeria-wide business development campaign.',
  robots: { index: true, follow: true }
};

export default async function Mission30RegistrationPage({ searchParams }: { searchParams: Promise<{ submitted?: string; error?: string }> }) {
  const params = await searchParams;
  return (
    <main className="min-h-screen bg-background text-text">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
          <Link href="/mission-30/register" className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-[5px] border border-gold/60 text-sm font-bold text-gold">V</span>
            <span><span className="block text-sm font-semibold tracking-wide">VECTOR CODES</span><span className="block text-[9px] uppercase tracking-[0.22em] text-muted">Mission 30</span></span>
          </Link>
          <Link href="/careers" className="text-xs text-muted hover:text-gold">General careers <ArrowRight className="ml-1 inline" size={13} /></Link>
        </div>
      </header>
      <section className="border-b border-line">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[1.1fr_.9fr] lg:items-center lg:py-20">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-gold">Open registration · Nigeria-wide</p>
            <h1 className="mt-5 text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">Be part of <span className="text-gold">Mission 30.</span></h1>
            <p className="mt-5 max-w-xl text-sm leading-7 text-muted sm:text-base">Join Vector Codes in building meaningful business relationships and opening opportunities with organisations across Nigeria. We welcome motivated applicants with or without previous sales experience.</p>
            <div className="mt-7 flex flex-wrap gap-5 text-xs text-muted">
              <span className="flex items-center gap-2"><Globe2 size={15} className="text-gold" /> Remote across Nigeria</span>
              <span className="flex items-center gap-2"><Target size={15} className="text-gold" /> Business development</span>
              <span className="flex items-center gap-2"><ShieldCheck size={15} className="text-gold" /> Founder-reviewed</span>
            </div>
          </div>
          <div className="rounded-[7px] border border-line-strong bg-surface p-6 sm:p-8">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">Commission structure</p>
            <p className="mt-3 text-5xl font-semibold tracking-tight text-gold">10%</p>
            <p className="mt-2 text-sm font-medium">On eligible payments received</p>
            <p className="mt-3 text-sm leading-6 text-muted">Commission is based on eligible client payments actually received by Vector Codes, not proposals or unpaid deal values. No fixed salary or guaranteed earnings.</p>
          </div>
        </div>
      </section>
      <section className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-8 lg:grid-cols-[.7fr_1.3fr]">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold">Apply to participate</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight">Start with your application.</h2>
          <p className="mt-4 text-sm leading-7 text-muted">Tell us about yourself, your location and how you would approach business development. Every application is reviewed before an invitation is issued.</p>
        </div>
        <div className="rounded-[7px] border border-line-strong bg-surface p-5 sm:p-8">
          {params.submitted ? <div role="status" className="mb-5 flex gap-3 rounded-[5px] border border-emerald-700/50 bg-emerald-950/30 p-4 text-sm text-emerald-200"><CheckCircle2 size={18} className="shrink-0" /> Application received. The Vector Codes team will review it. Please wait for an email or phone contact; do not create a staff account.</div> : null}
          <Mission30ApplicationForm error={params.error} />
        </div>
      </section>
      <footer className="border-t border-line px-5 py-7 text-center text-xs text-muted">© {new Date().getFullYear()} Vector Codes. Mission 30.</footer>
    </main>
  );
}
