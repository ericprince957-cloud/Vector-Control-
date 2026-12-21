import Link from 'next/link';
import { notFound } from 'next/navigation';

const sections: Record<string, { title: string; description: string; next: string }> = {
  products: { title: 'Products', description: 'Your canonical SolarNaija product catalogue. Products will be imported, reviewed and published here.', next: 'The product importer is being connected to the dedicated SolarNaija database.' },
  offers: { title: 'Merchant offers', description: 'Manage product offers by merchant, country and currency.', next: 'Offer management will become available after the SolarNaija backend is provisioned.' },
  merchants: { title: 'Merchants', description: 'Retailers, distributors, manufacturers and installation partners.', next: 'Merchant records will be stored separately from Vector Control CRM records.' },
  programs: { title: 'Affiliate programmes', description: 'Track partner approval, attribution rules and commission terms.', next: 'Only approved affiliate URLs will be used for tracked outbound links.' },
  clicks: { title: 'Outbound clicks', description: 'Understand which product offers generate merchant visits.', next: 'Click analytics will be recorded after the tracking endpoint is deployed.' },
  commissions: { title: 'Commissions', description: 'Reconcile confirmed affiliate earnings and reversals.', next: 'Clicks will never be counted as earned commissions.' },
  content: { title: 'Editorial content', description: 'Manage product reviews, buying guides and articles.', next: 'Published content will have editable SEO metadata and structured data.' },
  settings: { title: 'Settings', description: 'Manage supported markets, currencies, categories and publishing rules.', next: 'Settings will be stored in the SolarNaija database.' }
};

export default async function SolarSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const item = sections[section];
  if (!item) notFound();

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">SolarNaija workspace</p>
        <h1 className="mt-2 text-2xl font-semibold text-text">{item.title}</h1>
        <p className="mt-1 text-sm text-muted">{item.description}</p>
      </div>
      <section className="rounded-xl border border-line bg-surface p-5">
        <p className="text-sm font-medium text-text">Backend setup required</p>
        <p className="mt-2 text-sm leading-6 text-muted">{item.next}</p>
        <p className="mt-3 text-xs text-muted">No sample records are displayed here. This workspace will show live SolarNaija records once the separate database is connected.</p>
      </section>
      <Link href="/solar/overview" className="inline-flex text-sm font-medium text-gold hover:underline">← Back to SolarNaija overview</Link>
    </div>
  );
}
