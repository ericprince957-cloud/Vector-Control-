'use client';

import { FormDialog } from './form-dialog';
import { Field, Textarea } from './ui';
import type { ActionState } from '@/lib/validators';

type Action = (fd: FormData) => Promise<ActionState>;

export function ConversionReviewControls({ requestId, action }: { requestId: string; action: Action }) {
  const submit = (decision: 'approve' | 'reject') => async (fd: FormData) => {
    fd.set('request_id', requestId);
    fd.set('decision', decision);
    return action(fd);
  };
  return (
    <div className="flex flex-wrap gap-2">
      <FormDialog title="Approve client conversion" description="This creates a live client and a won deal at the proposed price. It does not start a project or record payment." triggerLabel="Approve" triggerSize="sm" icon="none" action={submit('approve')} submitLabel="Approve conversion">
        <Field label="Founder note" hint="Optional note for the staff member."><Textarea name="founder_note" rows={2} placeholder="Optional feedback" /></Field>
      </FormDialog>
      <FormDialog title="Reject conversion request" description="The lead remains in the staff member's pipeline. Add a reason so they know what to correct." triggerLabel="Reject" triggerVariant="danger" triggerSize="sm" icon="none" action={submit('reject')} submitLabel="Reject request">
        <Field label="Reason / founder note"><Textarea name="founder_note" rows={3} placeholder="Explain why this request is not approved." /></Field>
      </FormDialog>
    </div>
  );
}
