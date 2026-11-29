'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Circle } from 'lucide-react';
import { Select } from './ui';
import { useToast } from './toast';
import { TASK_STATUSES, label } from '@/lib/constants';
import { cn } from '@/lib/utils';
import type { ActionState } from '@/lib/validators';

/**
 * One-click checklist control. Ticking saves immediately (no separate "Set" button) and the
 * counts on this page, the overview and the project progress refresh from the saved result.
 * If the save fails the tick is rolled back so it never shows done when it is not.
 */
export function TaskCheck({ taskId, title, status, action }: { taskId: string; title: string; status: string; action: (fd: FormData) => Promise<ActionState> }) {
  const [value, setValue] = useState(status);
  const [pending, start] = useTransition();
  const { notify } = useToast();
  const router = useRouter();
  const done = value === 'done';

  function save(next: string) {
    const previous = value;
    setValue(next);
    const fd = new FormData();
    fd.set('id', taskId);
    fd.set('status', next);
    start(async () => {
      try {
        const res = await action(fd);
        notify(res.ok, res.message);
        if (!res.ok) setValue(previous);
        else router.refresh();
      } catch {
        notify(false, 'The request failed. Check your connection and try again.');
        setValue(previous);
      }
    });
  }

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => save(done ? 'todo' : 'done')}
        aria-pressed={done}
        aria-label={done ? `Mark “${title}” as not done` : `Mark “${title}” as done`}
        className={cn('shrink-0 rounded-full transition-transform hover:scale-110 disabled:opacity-50', done ? 'text-success' : 'text-muted hover:text-text')}
      >
        {done ? <CheckCircle2 size={22} /> : <Circle size={22} />}
      </button>
      <Select aria-label={`Status of ${title}`} value={value} disabled={pending} onChange={(e) => save(e.target.value)} className="min-h-8 !py-1 text-xs">
        {TASK_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
      </Select>
    </div>
  );
}
