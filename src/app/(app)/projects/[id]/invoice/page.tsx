import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { requireProfile } from '@/lib/auth';
import { formatNGN, formatDate } from '@/lib/utils';
import { netAmount } from '@/lib/ui-helpers';
import { InvoicePrintButton } from '@/components/invoice-print-button';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Project invoice' };
type RelatedClient = { company_name: string; contact_name: string | null; email: string | null; phone: string | null; location: string | null };

export default async function ProjectInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const profile = await requireProfile();
  if (profile.role === 'staff') redirect('/overview');
  const { id } = await params;
  const supabase = await createClient();
  const { data: project } = await supabase.from('projects')
    .select('id, project_name, client_name, description, contract_value, currency, created_at, due_date, prospect:live_clients(company_name:client_name, contact_name, email, phone)')
    .eq('id', id).maybeSingle();
  if (!project) notFound();
  const { data: paymentRows } = await supabase.from('payments').select('amount, status, transaction_type').eq('project_id', id);
  const received = (paymentRows ?? []).reduce((sum, payment) => sum + netAmount(payment), 0);
  const balance = Math.max(0, Number(project.contract_value) - received);
  const client = (Array.isArray(project.prospect) ? project.prospect[0] : project.prospect) as RelatedClient | null;
  const invoiceNumber = `VC-${new Date().getFullYear()}-${project.id.slice(0, 8).toUpperCase()}`;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link href={`/projects/${id}`} className="text-sm text-muted hover:text-gold">← Back to project</Link>
        <InvoicePrintButton />
      </div>
      <article className="invoice-print rounded-xl border border-line bg-white p-6 text-[#171717] shadow-xl sm:p-10">
        <header className="flex flex-wrap items-start justify-between gap-6 border-b-2 border-[#d4af37] pb-6">
          <div className="flex items-center gap-3">
            <Image src="/logo.png" alt="Vector Codes logo" width={64} height={64} className="h-16 w-16 rounded-full object-contain" />
            <div>
              <h1 className="text-xl font-bold tracking-wide">VECTOR CODES</h1>
              <p className="text-xs uppercase tracking-[0.18em] text-[#777]">Web Development & Digital Solutions</p>
              <p className="mt-2 text-xs text-[#555]">vectorcodes15@gmail.com</p>
              <p className="text-xs text-[#555]">vectorcodes.vercel.app</p>
            </div>
          </div>
          <div className="text-right">
            <h2 className="text-3xl font-bold tracking-widest">INVOICE</h2>
            <p className="mt-2 text-sm text-[#555]">Invoice no. <strong>{invoiceNumber}</strong></p>
            <p className="text-sm text-[#555]">Date: {formatDate(new Date().toISOString())}</p>
            <p className="text-sm text-[#555]">Due: {formatDate(project.due_date)}</p>
          </div>
        </header>
        <section className="grid gap-6 py-7 sm:grid-cols-2">
          <div>
            <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#8a7420]">Billed to</p>
            <p className="font-semibold">{client?.company_name || project.client_name}</p>
            {client?.contact_name ? <p className="text-sm text-[#555]">{client.contact_name}</p> : null}
            {client?.email ? <p className="text-sm text-[#555]">{client.email}</p> : null}
            {client?.phone ? <p className="text-sm text-[#555]">{client.phone}</p> : null}
            {client?.location ? <p className="text-sm text-[#555]">{client.location}</p> : null}
          </div>
          <div className="sm:text-right">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#8a7420]">From</p>
            <p className="font-semibold">Vector Codes</p>
            <p className="text-sm text-[#555]">Nigeria</p>
            <p className="text-sm text-[#555]">vectorcodes15@gmail.com</p>
          </div>
        </section>
        <table className="w-full border-collapse text-sm">
          <thead><tr className="border-y border-[#ddd] text-left text-[10px] uppercase tracking-wider text-[#666]"><th className="py-3 pr-3">Description</th><th className="py-3 text-right">Amount</th></tr></thead>
          <tbody><tr className="border-b border-[#eee]"><td className="py-5 pr-3 align-top"><p className="font-semibold">{project.project_name}</p>{project.description ? <p className="mt-1 whitespace-pre-wrap text-xs text-[#666]">{project.description}</p> : null}</td><td className="py-5 text-right font-semibold tabular-nums">{formatNGN(project.contract_value)}</td></tr></tbody>
        </table>
        <section className="ml-auto mt-7 w-full max-w-xs space-y-2 text-sm">
          <div className="flex justify-between gap-4 text-[#555]"><span>Invoice total</span><span>{formatNGN(project.contract_value)}</span></div>
          <div className="flex justify-between gap-4 text-[#555]"><span>Payments received</span><span>{formatNGN(received)}</span></div>
          <div className="flex justify-between gap-4 border-t border-[#d4af37] pt-3 text-base font-bold"><span>Balance due</span><span>{formatNGN(balance)}</span></div>
        </section>
        <footer className="mt-14 border-t border-[#eee] pt-5 text-center text-xs text-[#777]">Thank you for choosing Vector Codes. We appreciate your business.</footer>
      </article>
      <p className="no-print mt-3 text-center text-xs text-muted">Choose “Save as PDF” in your browser’s print destination to download this invoice.</p>
    </div>
  );
}
