'use client';

import { useState, useTransition } from 'react';
import { Select, Field, Input } from './ui';
import { FormDialog } from './form-dialog';
import { useToast } from './toast';
import { LEAD_STATUSES, label } from '@/lib/constants';
import { cn } from '@/lib/utils';
import type { ActionState } from '@/lib/validators';

const accent: Record<string, string> = {
  new: 'border-line-strong text-muted',
  contacted: 'border-line-strong text-text',
  responded: 'border-sky-700/50 text-info',
  interested: 'border-gold/60 text-gold',
  converted: 'border-emerald-700/60 text-success',
  not_interested: 'border-red-800/60 text-danger',
  on_hold: 'border-amber-700/60 text-warn'
};

type Action = (fd: FormData) => Promise<ActionState>;

/**
 * Lead stage control. Conversion into a Live client is a separate founder-only step that
 * asks for the final agreed price (this creates the client and a won deal, nothing else).
 */
export function LeadStatusSelect({ leadId, status, action, convertAction, canConvert }: {
  leadId: string;
  status: string;
  action: Action;
  convertAction?: Action;
  canConvert?: boolean;
}) {
  const [value, setValue] = useState(status);
  const [pending, start] = useTransition();
  const { notify } = useToast();

  if (value === 'converted') {
    return <span className={cn('inline-flex min-h-8 items-center rounded-full border px-3 text-xs font-medium', accent.converted)}>Live client</span>;
  }

  function change(next: string) {
    const previous = value;
    setValue(next);
    const fd = new FormData();
    fd.set('id', leadId);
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

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        aria-label="Lead status"
        value={value}
        disabled={pending}
        onChange={(e) => change(e.target.value)}
        className={cn('min-h-8 w-auto rounded-full !py-1 pl-3 text-xs font-medium', accent[value] ?? accent.new)}
      >
        {LEAD_STATUSES.filter((s) => s !== 'converted').map((s) => <option key={s} value={s}>{label(s)}</option>)}
      </Select>
      {canConvert && convertAction ? (
        <FormDialog
          title="Convert to live client"
          description="Confirm the final price agreed. This creates the client and a won deal. It does not start a project, record a payment or change your balance."
          triggerLabel="Convert"
          triggerVariant="subtle"
          triggerSize="sm"
          icon="none"
          action={async (fd) => {
            fd.set('id', leadId);
            const result = await convertAction(fd);
            if (result.ok) setValue('converted');
            return result;
          }}
          submitLabel="Confirm conversion"
        >
          <Field label="Final agreed price (₦) *" hint="The amount the client actually agreed to pay.">
            <Input name="agreed_price" type="number" min="1" step="0.01" required placeholder="e.g. 85000" />
          </Field>
        </FormDialog>
      ) : null}
    </div>
  );
}
