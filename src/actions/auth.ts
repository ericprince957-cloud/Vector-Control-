'use server';

import { redirect } from 'next/navigation';
import { createClient, createAdminClient } from '@/lib/supabase/server';
import { createHash } from 'node:crypto';

export async function login(formData: FormData) {
  const supabase = await createClient();
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const password = String(formData.get('password') ?? '');

  if (!email || !password) redirect('/login?error=' + encodeURIComponent('Enter both your registered email address and password.'));

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    const message = error.message.toLowerCase();
    if (message.includes('email not confirmed')) redirect('/login?error=' + encodeURIComponent('Your email address has not been confirmed. Contact the Vector Codes founder to verify your staff account.'));
    if (message.includes('invalid login credentials')) redirect('/login?error=' + encodeURIComponent('The email or password is incorrect. Check that you are using the exact email address registered for your staff account.'));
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
  if (profile.must_change_password) redirect('/change-password');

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

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    redirect('/login?error=' + encodeURIComponent('Enter a valid staff email address to receive a password reset code.'));
  }

  const { error } = await supabase.auth.resetPasswordForEmail(email);
  if (error) {
    const authError = error as typeof error & { status?: number; code?: string };
    if (authError.status === 429 || authError.code === 'over_email_send_rate_limit') {
      redirect('/login?error=' + encodeURIComponent('A reset email was requested recently. Please wait at least 10 seconds, then try again.'));
    }
    redirect('/login?error=' + encodeURIComponent('We could not send the reset code. Please try again shortly or contact the founder.'));
  }

  redirect('/reset-password?email=' + encodeURIComponent(email));
}

export async function verifyRecoveryCode(formData: FormData) {
  const supabase = await createClient();
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const token = String(formData.get('token') ?? '').replace(/\s/g, '');

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    redirect('/login?error=' + encodeURIComponent('Enter the email address that received the reset code.'));
  }
  if (!/^\d{8}$/.test(token)) {
    redirect('/reset-password?email=' + encodeURIComponent(email) + '&error=' + encodeURIComponent('Enter the eight-digit code from your password reset email.'));
  }

  const { error } = await supabase.auth.verifyOtp({ email, token, type: 'recovery' });
  if (error) redirect('/reset-password?email=' + encodeURIComponent(email) + '&error=' + encodeURIComponent('That code is invalid or has expired. Request a new password reset code and try again.'));

  redirect('/reset-password?email=' + encodeURIComponent(email) + '&verified=1');
}

export async function updatePassword(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login?error=' + encodeURIComponent('Verify your password reset code before choosing a new password.'));

  const password = String(formData.get('password') ?? '');
  const confirm = String(formData.get('confirm') ?? '');
  if (password.length < 8) redirect('/reset-password?error=' + encodeURIComponent('Password must be at least 8 characters'));
  if (password !== confirm) redirect('/reset-password?error=' + encodeURIComponent('Passwords do not match'));

  const { error } = await supabase.auth.updateUser({ password });
  if (error) redirect('/reset-password?error=' + encodeURIComponent('Could not update password. Please try again.'));

  const admin = await createAdminClient();
  const { error: profileError } = await admin.from('profiles').update({ must_change_password: false }).eq('id', user.id);
  if (profileError) redirect('/reset-password?error=' + encodeURIComponent('Your password was changed, but account setup needs the founder’s help. Please contact the founder before signing out.'));

  redirect('/overview');
}

/** First-login password change. */
export async function changeFirstPassword(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const password = String(formData.get('password') ?? '');
  const confirm = String(formData.get('confirm') ?? '');
  const fail = (m: string): never => redirect('/change-password?error=' + encodeURIComponent(m));
  if (password.length < 8) fail('Password must be at least 8 characters');
  if (password !== confirm) fail('Passwords do not match');

  const { error } = await supabase.auth.updateUser({ password });
  if (error) fail('Could not update your password. Try a stronger one.');

  const admin = await createAdminClient();
  const { error: flagError } = await admin.from('profiles').update({ must_change_password: false }).eq('id', user.id);
  if (flagError) fail('Password saved, but we could not finish setup. Please contact the founder before signing out.');

  redirect('/overview');
}

/** Verify a one-time staff invitation code and establish the first password. */
export async function activateInvitedAccount(formData: FormData) {
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const code = String(formData.get('code') ?? '').replace(/\s/g, '');
  const password = String(formData.get('password') ?? '');
  const confirm = String(formData.get('confirm') ?? '');
  const fail = (message: string): never => redirect('/activate?email=' + encodeURIComponent(email) + '&error=' + encodeURIComponent(message));
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail('Enter the email address that received your invitation.');
  if (!/^\d{8}$/.test(code)) fail('Enter the eight-digit code from your invitation email.');
  if (password.length < 10) fail('Your password must contain at least 10 characters.');
  if (password !== confirm) fail('Your passwords do not match.');

  const admin = await createAdminClient();
  const codeHash = createHash('sha256').update(code).digest('hex');
  const { data: invite, error } = await admin.from('staff_invitation_codes')
    .select('id,user_id,expires_at,used_at,attempts')
    .eq('email', email).eq('code_hash', codeHash).is('used_at', null)
    .order('created_at', { ascending: false }).limit(1).maybeSingle();

  if (error) fail('We could not verify this invitation. Please try again.');
  if (!invite) {
    const { data: latest } = await admin.from('staff_invitation_codes')
      .select('id,attempts,used_at,expires_at').eq('email', email)
      .is('used_at', null).order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (latest && latest.attempts < 5 && new Date(latest.expires_at) > new Date()) {
      await admin.from('staff_invitation_codes').update({ attempts: latest.attempts + 1 }).eq('id', latest.id);
    }
    return fail('That code is incorrect or expired. Check your email or ask the founder to resend the invitation.');
  }
  const validInvite = invite;
  if (validInvite.used_at || new Date(validInvite.expires_at) <= new Date()) fail('This activation code has expired. Ask the founder to send a new invitation.');
  if (validInvite.attempts >= 5) fail('Too many incorrect attempts. Ask the founder to send a new invitation.');

  const { data: claimed, error: claimError } = await admin.from('staff_invitation_codes')
    .update({ used_at: new Date().toISOString() }).eq('id', validInvite.id).is('used_at', null).select('id').maybeSingle();
  if (claimError || !claimed) fail('This activation code has already been used. Ask the founder to send a new invitation.');

  const { error: passwordError } = await admin.auth.admin.updateUserById(validInvite.user_id, { password, email_confirm: true });
  if (passwordError) fail('We could not set your password. Contact the founder for a new activation code.');

  const { error: profileError } = await admin.from('profiles').update({
    is_active: true, invitation_pending: false, must_change_password: false
  }).eq('id', validInvite.user_id);
  if (profileError) fail('Your password was saved, but account activation needs founder assistance.');

  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
  if (signInError) fail('Your account is activated. Please sign in with your new password.');
  redirect('/overview');
}
