import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';

export function PageHeader({ title, description, back, eyebrow, children }: {
  title: string;
  description?: string;
  back?: { href: string; label: string };
  eyebrow?: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back ? (
          <Link href={back.href} className="mb-2 inline-flex items-center gap-1 text-xs text-muted hover:text-gold">
            <ChevronLeft size={14} aria-hidden /> {back.label}
          </Link>
        ) : eyebrow ? (
          <p className="vc-eyebrow mb-1.5 !text-gold/80">{eyebrow}</p>
        ) : null}
        <h1 className="text-[22px] font-semibold leading-tight tracking-tight">{title}</h1>
        {description ? <p className="mt-1 max-w-3xl text-[13px] text-muted">{description}</p> : null}
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
    </header>
  );
}
