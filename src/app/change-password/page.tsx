import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { changeFirstPassword } from '@/actions/auth';
import { getProfile } from '@/lib/auth';
import { AuthFrame } from '@/components/auth-frame';
import { SubmitButton } from '@/components/submit-button';
import { Field, Input, Notice } from '@/components/ui';

export const metadata: Metadata = { title: 'Create your password' };
export const dynamic = 'force-dynamic';

export default async function ChangePasswordPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const profile = await getProfile();
  if (!profile) redirect('/login');
  if (!profile.is_active) redirect('/access-denied');
  if (!profile.must_change_password) redirect('/overview');
  const { error } = await searchParams;

  return (
    <AuthFrame title="Create your own password" subtitle="You signed in with the temporary password. Choose your own to continue. You will only do this once.">
      <div className="space-y-4">
        {error ? <Notice tone="danger">{error}</Notice> : null}
        <form action={changeFirstPassword} className="space-y-4">
          <Field label="New password" hint="At least 8 characters. It cannot be the temporary password."><Input name="password" type="password" required minLength={8} autoComplete="new-password" /></Field>
          <Field label="Confirm new password"><Input name="confirm" type="password" required minLength={8} autoComplete="new-password" /></Field>
          <SubmitButton className="w-full" pendingLabel="Saving…">Save and continue</SubmitButton>
        </form>
      </div>
    </AuthFrame>
  );
}
