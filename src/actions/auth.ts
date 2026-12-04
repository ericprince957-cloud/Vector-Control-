'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient, createAdminClient } from '@/lib/supabase/server';
import { DEFAULT_PASSWORD } from '@/lib/invite';

export async function login(formData: FormData) {
  const supabase = await createClient();
  const email = String(formData.get('email') ?? '');
  const password = String(formData.get('password') ?? '');

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) redirect('/login?error=' + encodeURIComponent('Invalid email or password'));

  const { data: { user } } = await supabase.auth.getUser();
  const { data: profileRecord } = await supabase
    .from('profiles')
    .select('is_active, invitation_pending, must_change_password')
    .eq('id', user?.id ?? '')
    .maybeSingle();

  // Keep this narrow runtime shape explicit: the query can return no profile
  // during auth bootstrap, and no caller should infer access from user metadata.
  const profile = profileRecord as { is_active: boolean; invitation_pending?: boolean; must_change_password?: boolean } | null;

  if (!profile) {
    await supabase.auth.signOut();
    redirect('/login?error=' + encodeURIComponent('No staff profile exists for this account'));
  }
  if (profile.invitation_pending) {
    await supabase.auth.signOut();
    redirect('/login?error=' + encodeURIComponent('Accept the invitation in your email first, then sign in here.'));
  }
  if (!profile.is_active) {
    redirect('/access-denied');
  }
  // First login with the temporary password: they must choose their own before anything else.
  if (profile.must_change_password) {
    redirect('/change-password');
  }

  const next = String(formData.get('next') ?? '');
  redirect(next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/login') ? next : '/overview');
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/login');
}

export async function requestPasswordReset(formData: FormData) {
  const supabase = await createClient();
  const email = String(formData.get('email') ?? '');
  const headerList = await headers();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  const host = headerList.get('x-forwarded-host') ?? headerList.get('host') ?? 'localhost:3000';
  const proto = headerList.get('x-forwarded-proto') ?? 'http';
  const base = appUrl || `${proto}://${host}`;
  await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${base}/reset-password` });
  redirect('/login?message=' + encodeURIComponent('If the email exists, a reset link has been sent'));
}

export async function updatePassword(formData: FormData) {
  const supabase = await createClient();
  const password = String(formData.get('password') ?? '');
  const confirm = String(formData.get('confirm') ?? '');
  if (password.length < 8) redirect('/reset-password?error=' + encodeURIComponent('Password must be at least 8 characters'));
  if (password !== confirm) redirect('/reset-password?error=' + encodeURIComponent('Passwords do not match'));

  const { error } = await supabase.auth.updateUser({ password, data: { must_change_password: false } });
  if (error) redirect('/reset-password?error=' + encodeURIComponent('Could not update password'));
  redirect('/overview');
}

/**
 * First-login password change. The temporary password cannot be reused, and the
 * "must change" flag is cleared server-side only after the new password is saved.
 */
export async function changeFirstPassword(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const password = String(formData.get('password') ?? '');
  const confirm = String(formData.get('confirm') ?? '');
  const fail = (m: string): never => redirect('/change-password?error=' + encodeURIComponent(m));
  if (password.length < 8) fail('Password must be at least 8 characters');
  if (password !== confirm) fail('Passwords do not match');
  if (password === DEFAULT_PASSWORD) fail('Choose a different password. The temporary password cannot be reused.');

  const { error } = await supabase.auth.updateUser({ password, data: { must_change_password: false } });
  if (error) fail('Could not update your password. Try a stronger one.');

  const admin = await createAdminClient();
  const { error: flagError } = await admin.from('profiles').update({ must_change_password: false }).eq('id', user.id);
  if (flagError) fail('Password saved, but we could not finish setup. Please try again.');

  redirect('/overview');
}
