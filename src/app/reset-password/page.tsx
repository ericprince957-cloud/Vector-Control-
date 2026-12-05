import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import { updatePassword, verifyRecoveryCode } from '@/actions/auth';
import { AuthFrame } from '@/components/auth-frame';
import { SubmitButton } from '@/components/submit-button';
import { Field, Input, Notice } from '@/components/ui';

export const metadata: Metadata = { title: 'Reset your password' };

export default async function ResetPasswordPage({
  searchParams
}: {
  searchParams: Promise<{ email?: string; error?: string }>
}) {
  const { email = '', error } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  return (
    <AuthFrame
      title={user ? 'Set a new password' : 'Verify your reset code'}
      subtitle={user
        ? 'Choose a strong password of at least 8 characters.'
        : 'Enter the eight-digit code sent to your staff email address.'}
    >
      <div className="space-y-4">
        {error ? <Notice tone="danger">{error}</Notice> : null}

        {user ? (
          <form action={updatePassword} className="space-y-4">
            <Field label="New password"><Input name="password" type="password" required minLength={8} autoComplete="new-password" /></Field>
            <Field label="Confirm password"><Input name="confirm" type="password" required minLength={8} autoComplete="new-password" /></Field>
            <SubmitButton className="w-full" pendingLabel="Updating…">Update password</SubmitButton>
          </form>
        ) : (
          <form action={verifyRecoveryCode} className="space-y-4">
            <Field label="Staff email">
              <Input name="email" type="email" required defaultValue={email} autoComplete="email" placeholder="you@vectorcodes.com" />
            </Field>
            <Field label="Eight-digit reset code">
              <Input name="token" type="text" required inputMode="numeric" pattern="[0-9]{8}" minLength={8} maxLength={8} autoComplete="one-time-code" placeholder="12345678" />
            </Field>
            <SubmitButton className="w-full" pendingLabel="Verifying…">Verify code</SubmitButton>
          </form>
        )}
      </div>
    </AuthFrame>
  );
}
