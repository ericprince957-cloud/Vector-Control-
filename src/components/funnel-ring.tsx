'use client';

import { useEffect, useState } from 'react';

export type FunnelSegment = { key: string; label: string; value: number; color: string };

/**
 * Segmented ring. Each segment is a share of the total; on load the segments
 * sweep round and the centre number counts up, so it visibly "rolls".
 */
export function FunnelRing({ segments, total, centre, sub, size = 120, stroke = 12 }: {
  segments: FunnelSegment[];
  total: number;
  centre: number; // percent shown in the middle
  sub: string;
  size?: number;
  stroke?: number;
}) {
  const [go, setGo] = useState(false);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { setGo(true); setShown(centre); return; }
    const t = requestAnimationFrame(() => setGo(true));
    const start = performance.now();
    const dur = 1100;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      setShown(Math.round(centre * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(t); cancelAnimationFrame(raf); };
  }, [centre]);

  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }} role="img" aria-label={`${Math.round(centre)} percent of leads became clients`}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-surface-3)" strokeWidth={stroke} />
        {total > 0 && segments.filter((s) => s.value > 0).map((s, i) => {
          const len = (s.value / total) * c;
          const gap = Math.min(3, len * 0.2);
          const el = (
            <circle
              key={s.key}
              cx={size / 2} cy={size / 2} r={r} fill="none"
              stroke={s.color} strokeWidth={stroke}
              strokeDasharray={`${go ? Math.max(0, len - gap) : 0} ${c}`}
              strokeDashoffset={-offset}
              style={{ transition: `stroke-dasharray 900ms cubic-bezier(.2,.7,.2,1) ${i * 120}ms` }}
            />
          );
          offset += len;
          return el;
        })}
      </svg>
      <div className="absolute text-center leading-tight">
        <p className="vc-num text-xl font-semibold">{shown}%</p>
        <p className="text-[10px] text-muted">{sub}</p>
      </div>
    </div>
  );
}
