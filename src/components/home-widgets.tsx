import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Circular progress ring (0–100) with a centred label. Pure SVG, no client JS. */
export function Ring({ value, size = 120, stroke = 10, label, sub, className }: { value: number; size?: number; stroke?: number; label?: ReactNode; sub?: string; className?: string }) {
  const pct = Math.max(0, Math.min(100, value));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className={cn('relative inline-flex items-center justify-center', className)} style={{ width: size, height: size }} role="img" aria-label={`${Math.round(pct)} percent`}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-surface-3)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-gold)" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} />
      </svg>
      <div className="absolute text-center leading-tight">
        <p className="vc-num text-xl font-semibold">{label ?? `${Math.round(pct)}%`}</p>
        {sub ? <p className="text-[10px] text-muted">{sub}</p> : null}
      </div>
    </div>
  );
}

/** Small progress ring for dark (ink) cards. */
export function MiniRing({ value, size = 30 }: { value: number; size?: number }) {
  const pct = Math.max(0, Math.min(100, value));
  const r = (size - 4) / 2;
  const c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} className="-rotate-90 shrink-0" role="img" aria-label={`${Math.round(pct)} percent`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,.18)" strokeWidth="3" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} />
    </svg>
  );
}

/** Tile used inside the dark overview card: big number + caption. */
export function InkTile({ value, label, light }: { value: ReactNode; label: string; light?: boolean }) {
  return (
    <div className={cn('vc-ink-tile flex min-h-[88px] flex-1 flex-col justify-between p-3', light && 'is-light')}>
      <p className="vc-num text-2xl font-semibold leading-none">{value}</p>
      <p className="vc-muted text-[11px]">{label}</p>
    </div>
  );
}

/** Dark summary card used at the top of module pages: a title plus a row of big-number tiles. */
export function InkSummary({ title, subtitle, tiles, className }: {
  title: string;
  subtitle?: string;
  tiles: { value: ReactNode; label: string; light?: boolean }[];
  className?: string;
}) {
  return (
    <section aria-label={title} className={cn('vc-ink mb-5 p-5', className)}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">{title}</h2>
          {subtitle ? <p className="vc-muted mt-0.5 text-xs">{subtitle}</p> : null}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tiles.map((t) => <InkTile key={t.label} value={t.value} label={t.label} light={t.light} />)}
      </div>
    </section>
  );
}
