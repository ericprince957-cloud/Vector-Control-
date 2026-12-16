import Link from 'next/link';

export function PlansBanner() {
  return (
    <Link
      href="/plans"
      className="group mb-6 flex items-center justify-between gap-4 rounded-2xl border border-amber-300/30 bg-gradient-to-r from-amber-50 via-white to-amber-100/60 p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:from-amber-950/30 dark:via-surface dark:to-amber-900/20"
    >
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-amber-950 dark:text-amber-100">The idea isn&apos;t dead. It&apos;s waiting for its funding milestone.</span>
        <span className="mt-1 block text-xs text-amber-900/70 dark:text-amber-200/70">Open company plans and track what we&apos;re building next.</span>
      </span>
      <span aria-hidden="true" className="shrink-0 rounded-full border border-amber-400/40 px-3 py-1.5 text-xs font-semibold text-amber-900 transition group-hover:bg-amber-200/60 dark:text-amber-100">View plans ↗</span>
    </Link>
  );
}
