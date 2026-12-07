import type { Metadata } from 'next';
import { activateInvitedAccount } from '@/actions/auth';
import { AuthFrame } from '@/components/auth-frame';
import { SubmitButton } from '@/components/submit-button';
import { Field, Input, Notice } from '@/components/ui';

export const metadata: Metadata = { title: 'Activate your Vector Control account' };

export default async function ActivatePage({ searchParams }: { searchParams: Promise<{ email?: string; error?: string }> }) {
  const { email = '', error } = await searchParams;
  return (
    <AuthFrame title="Activate your account" subtitle="Enter the one-time code from your invitation email and create your secure password.">
      <div className="space-y-4">
        {error ? <Notice tone="danger">{error}</Notice> : null}
        <form action={activateInvitedAccount} className="space-y-4">
          <Field label="Invited email address">
            <Input name="email" type="email" required defaultValue={email} autoComplete="email" />
          </Field>
          <Field label="8-digit activation code">
            <Input name="code" inputMode="numeric" pattern="[0-9]{8}" minLength={8} maxLength={8} required placeholder="00000000" autoComplete="one-time-code" />
          </Field>
          <Field label="Create password">
            <Input name="password" type="password" required minLength={10} autoComplete="new-password" />
          </Field>
          <Field label="Confirm password">
            <Input name="confirm" type="password" required minLength={10} autoComplete="new-password" />
          </Field>
          <p className="text-xs leading-5 text-muted">Your code expires after 30 minutes and can only be used once. Once verified, you will be signed in automatically.</p>
          <SubmitButton className="w-full" pendingLabel="Activating account…">Verify code & activate</SubmitButton>
        </form>
      </div>
    </AuthFrame>
  );
}
