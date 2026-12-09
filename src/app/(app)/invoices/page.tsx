import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { requireProfile } from '@/lib/auth';
import { PageHeader } from '@/components/page-header';
import { InvoiceGenerator } from '@/components/invoice-generator';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Invoice generator', description: 'Create and print branded Vector Codes invoices.' };

export default async function InvoicesPage() {
  const profile = await requireProfile();
  if (profile.role === 'staff') redirect('/overview');
  return (
    <>
      <PageHeader eyebrow="Finance" title="Invoice generator" description="Create professional, branded invoices for clients. Edit line items and see the invoice update live." />
      <InvoiceGenerator />
    </>
  );
}
