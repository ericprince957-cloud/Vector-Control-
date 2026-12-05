'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient, createAdminClient } from '@/lib/supabase/server';
import { DEFAULT_PASSWORD } from '@/lib/invite';

export async function login(formData: FormData) {
  const supabase = await createClient();
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const password = String(formData.get('password') ?? '');

  if (!email || !password) {
    redirect('/login?error=' + encodeURIComponent('Enter both your registered email address and password.'));
  }

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    const message = error.message.toLowerCase();
    if (message.includes('email not confirmed')) {
      redirect('/login?error=' + encodeURIComponent('Your email address has not been confirmed. Contact the Vector Codes founder to verify your staff account.'));
    }
    if (message.includes('invalid login credentials')) {
      redirect('/login?error=' + encodeURIComponent('The email or password is incorrect. Check that you are using the exact email address registered for your staff account.'));
    }
    redirect('/login?error=' + encodeURIComponent('We could not sign you in. Contact the founder with a screenshot of this error.'));
  }

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    await supabase.auth.signOut();
    redirect('/login?error=' + encodeURIComponent('Sign-in could not be completed. Please try again.'));
  }

  const { data: profileRecord, error: profileError } = await supabase
    .from('profiles')
    .select('is_active, invitation_pending, must_change_password')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError || !profileRecord) {
    await supabase.auth.signOut();
    redirect('/login?error=' + encodeURIComponent('No staff profile was found for this account. Contact the founder to verify your registered email.'));
  }

  const profile = profileRecord as { is_active: boolean; invitation_pending?: boolean; must_change_password?: boolean };

  if (profile.invitation_pending) {
    await supabase.auth.signOut();
    redirect('/login?error=' + encodeURIComponent('Your invitation is still pending. Open the invitation email and accept it before signing in.'));
  }
  if (!profile.is_active) {
    await supabase.auth.signOut();
    redirect('/access-denied');
  }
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
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const headerList = await headers();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  const host = headerList.get('x-forwarded-host') ?? headerList.get('host') ?? 'localhost:3000';
  const proto = headerList.get('x-forwarded-proto') ?? 'http';
  const base = appUrl || `${proto}://${host}`;
  if (!email || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) {\n    redirect('/login?error=' + encodeURIComponent('Enter a valid staff email address to receive a password reset link.'));\n  }\n\n  // This app uses Supabase SSR with the PKCE flow. The callback route must\n  // exchange the one-time code and store the session in secure cookies before\n  // the reset page can call updateUser().\n  const redirectTo = `${base}/auth/callback?next=${encodeURIComponent('/reset-password')}`;\n  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });\n  if (error) {\n    redirect('/login?error=' + encodeURIComponent('We could not send the reset email right now. Please try again or contact the founder.'));\n  }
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

  const { error } = await supabase.auth.updateUser({ password });
  if (error) fail('Could not update your password. Try a stronger one.');

  const admin = await createAdminClient();
  const { error: flagError } = await admin.from('profiles').update({ must_change_password: false }).eq('id', user.id);
  if (flagError) fail('Password saved, but we could not finish setup. Please contact the founder before signing out.');

  redirect('/overview');
}
