'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CornerDownLeft, Search } from 'lucide-react';
import { cn } from '@/lib/utils';

export type Command = { id: string; label: string; group: string; href?: string; run?: () => void; keywords?: string };

/** Global command palette (Ctrl/Cmd+K). Jump to any page, run quick actions, or search prospects. */
export function CommandPalette({ open, onClose, commands }: { open: boolean; onClose: () => void; commands: Command[] }) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) { setQuery(''); setIndex(0); setTimeout(() => inputRef.current?.focus(), 0); }
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matched = q
      ? commands.filter((c) => `${c.label} ${c.group} ${c.keywords ?? ''}`.toLowerCase().includes(q))
      : commands;
    const extra: Command[] = q
      ? [{ id: 'search-prospects', label: `Search prospects for “${query.trim()}”`, group: 'Search', href: `/prospects?q=${encodeURIComponent(query.trim())}` }]
      : [];
    return [...matched, ...extra];
  }, [query, commands]);

  useEffect(() => { setIndex(0); }, [query]);

  function choose(c: Command | undefined) {
    if (!c) return;
    onClose();
    if (c.run) c.run();
    else if (c.href) router.push(c.href);
  }

  if (!open) return null;

  let lastGroup = '';
  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center px-3 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Command palette">
      <div className="absolute inset-0 bg-black/70" onClick={onClose} aria-hidden />
      <div
        className="relative w-full max-w-xl overflow-hidden rounded-xl border border-line-strong bg-surface shadow-2xl shadow-black/60"
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
          else if (e.key === 'ArrowDown') { e.preventDefault(); setIndex((i) => Math.min(i + 1, results.length - 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setIndex((i) => Math.max(i - 1, 0)); }
          else if (e.key === 'Enter') { e.preventDefault(); choose(results[index]); }
        }}
      >
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search size={16} className="text-muted" aria-hidden />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a page, run an action, or search prospects…"
            aria-label="Command"
            className="h-12 flex-1 bg-transparent text-sm placeholder:text-muted/60 focus:outline-none"
          />
          <span className="vc-kbd">Esc</span>
        </div>
        <ul className="vc-scroll max-h-[50vh] overflow-y-auto p-2" role="listbox">
          {results.length === 0 ? <li className="px-3 py-8 text-center text-sm text-muted">No matches.</li> : null}
          {results.map((c, i) => {
            const header = c.group !== lastGroup ? c.group : null;
            lastGroup = c.group;
            return (
              <li key={c.id} role="presentation">
                {header ? <p className="vc-eyebrow px-3 pb-1 pt-3">{header}</p> : null}
                <button
                  type="button"
                  role="option"
                  aria-selected={i === index}
                  onMouseEnter={() => setIndex(i)}
                  onClick={() => choose(c)}
                  className={cn('flex w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-sm', i === index ? 'bg-surface-3 text-gold' : 'text-text')}
                >
                  <span className="truncate">{c.label}</span>
                  {i === index ? <CornerDownLeft size={13} className="shrink-0 text-muted" aria-hidden /> : null}
                </button>
              </li>
            );
          })}
        </ul>
        <div className="flex items-center gap-4 border-t border-line px-4 py-2 text-[11px] text-muted">
          <span><span className="vc-kbd">↑↓</span> navigate</span>
          <span><span className="vc-kbd">↵</span> open</span>
        </div>
      </div>
    </div>
  );
}
