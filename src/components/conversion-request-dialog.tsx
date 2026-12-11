'use client';

import { FormDialog } from './form-dialog';
import { Field, Input, Textarea } from './ui';
import type { ActionState } from '@/lib/validators';

type Action = (fd: FormData) => Promise<ActionState>;

export function ConversionRequestDialog({ leadId, action, disabled = false }: { leadId: string; action: Action; disabled?: boolean }) {
  if (disabled) return <span className="text-xs text-amber-600">Awaiting founder review</span>;
  return (
    <FormDialog
      title="Request client conversion"
      description="Submit the price discussed with the prospect. The lead becomes a client only after the founder approves."
      triggerLabel="Request conversion"
      triggerVariant="subtle"
      triggerSize="sm"
      icon="none"
      action={async (fd) => { fd.set('id', leadId); return action(fd); }}
      submitLabel="Send for approval"
    >
      <Field label="Proposed agreed price (₦) *" hint="Subject to founder confirmation.">
        <Input name="proposed_price" type="number" min="1" step="0.01" required placeholder="e.g. 85000" />
      </Field>
      <Field label="Note to founder" hint="Optional context about the conversation.">
        <Textarea name="staff_note" rows={3} placeholder="What did the prospect agree to?" />
      </Field>
    </FormDialog>
  );
}
