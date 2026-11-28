'use client';

import { useState, useTransition } from 'react';
import { Select, Field, Input } from './ui';
import { FormDialog } from './form-dialog';
import { useToast } from './toast';
import { PROSPECT_STATUSES, label } from '@/lib/constants';
import { cn } from '@/lib/utils';
import type { ActionState } from '@/lib/validators';

const accent: Record<string, string> = {
  new: 'border-line-strong text-muted',
  contacted: 'border-gold/50 text-gold',
  responded: 'border-sky-800 text-info',
  interested: 'border-sky-800 text-info',
  qualified: 'border-emerald-800 text-success',
  converted: 'border-emerald-700 text-success',
  disqualified: 'border-red-900 text-danger',
  on_hold: 'border-amber-900 text-warn'
};

/** Prospect stage control. Conversion is a separate price-confirmation step. */
export function StatusSelect({ prospectId, status, action }: {
  prospectId: string;
  status: string;
  action: (fd: FormData) => Promise<ActionState>;
}) {
  const [value, setValue] = useState(status);
  const [pending, start] = useTransition();
  const { notify } = useToast();

  function change(next: string) {
    const previous = value;
    setValue(next);
    const fd = new FormData();
    fd.set('id', prospectId);
    fd.set('status', next);
    start(async () => {
      try {
        const res = await action(fd);
        notify(res.ok, res.message);
        if (!res.ok) setValue(previous);
      } catch {
        notify(false, 'The request failed. Check your connection and try again.');
        setValue(previous);
      }
    });
  }

  const choices = PROSPECT_STATUSES.filter((s) => s !== 'converted' || value === 'converted');
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        aria-label="Prospect status"
        value={value}
        disabled={pending}
        onChange={(e) => change(e.target.value)}
        className={cn('min-h-8 w-auto rounded-full !py-1 pl-3 text-xs font-medium', accent[value] ?? accent.new)}
      >
        {choices.map((s) => <option key={s} value={s}>{label(s)}</option>)}
      </Select>
      {value !== 'converted' ? (
        <FormDialog
          title="Convert prospect to client"
          description="Confirm the final price agreed with the client. This creates a won deal, but does not start a project or record a payment."
          triggerLabel="Convert"
          triggerVariant="subtle"
          triggerSize="sm"
          icon="none"
          action={async (fd) => {
            fd.set('id', prospectId);
            fd.set('status', 'converted');
            const result = await action(fd);
            if (result.ok) setValue('converted');
            return result;
          }}
          submitLabel="Confirm conversion"
        >
          <Field label="Final agreed price (₦) *" hint="Enter the amount the client actually agreed to pay, not the prospect's estimate.">
            <Input name="agreed_price" type="number" min="1" step="0.01" required placeholder="e.g. 85000" />
          </Field>
        </FormDialog>
      ) : null}
    </div>
  );
}
