import Link from 'next/link';

const modules = [
  { href: '/solar/products', title: 'Products', description: 'Import, review, publish and archive catalogue products.' },
  { href: '/solar/offers', title: 'Merchant offers', description: 'Manage seller URLs, prices, currencies and availability.' },
  { href: '/solar/merchants', title: 'Merchants', description: 'Maintain retailer, distributor and manufacturer profiles.' },
  { href: '/solar/programs', title: 'Affiliate programmes', description: 'Record partner approvals, tracking rules and commission terms.' },
  { href: '/solar/clicks', title: 'Outbound clicks', description: 'Review tracked outbound visits and attribution.' },
  { href: '/solar/commissions', title: 'Commissions', description: 'Reconcile pending, approved, reversed and paid earnings.' },
  { href: '/solar/content', title: 'Editorial content', description: 'Manage buying guides, articles and product reviews.' },
  { href: '/solar/settings', title: 'Settings', description: 'Configure categories, markets and publishing rules.' }
];

export default function SolarOverviewPage() {
  const configured = Boolean(process.env.SOLARNAIJA_SUPABASE_URL && process.env.SOLARNAIJA_SUPABASE_SERVICE_ROLE_KEY);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">Founder workspace</p>
        <h1 className="mt-2 text-2xl font-semibold text-text">SolarNaija</h1>
        <p className="mt-1 text-sm text-muted">Affiliate product discovery and editorial operations.</p>
      </div>
      <section className="rounded-xl border border-line bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-text">Dedicated SolarNaija backend</p>
            <p className="mt-1 text-sm text-muted">{configured ? 'Backend credentials are present. Connection verification is still required.' : 'Backend connection has not been configured yet.'}</p>
          </div>
          <span className="rounded-full border border-line px-3 py-1 text-xs text-muted">{configured ? 'Credentials detected' : 'Setup required'}</span>
        </div>
        <p className="mt-3 text-xs leading-5 text-muted">SolarNaija has its own database. Vector Control provides the founder workspace without mixing SolarNaija records into the company CRM.</p>
      </section>
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {modules.map((module) => (
          <Link key={module.href} href={module.href} className="group rounded-xl border border-line bg-surface p-4 transition hover:border-gold/50 hover:bg-surface-2">
            <h2 className="text-sm font-semibold text-text group-hover:text-gold">{module.title}</h2>
            <p className="mt-2 text-xs leading-5 text-muted">{module.description}</p>
            <span className="mt-4 inline-flex text-xs font-medium text-gold">Open section →</span>
          </Link>
        ))}
      </section>
    </div>
  );
}
