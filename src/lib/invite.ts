import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Temporary password given to every newly invited person. It only works after they accept the
 * invitation from their email (the account is inactive until then) and the app forces them to
 * replace it on first login.
 */
export const DEFAULT_PASSWORD = '1234567';

type InviteInput = {
  email: string;
  fullName: string;
  role: 'staff' | 'admin';
  source: string;
};

/**
 * Invites someone by email and prepares their account:
 *  - the invitation email is sent (accepting it activates the account),
 *  - the temporary password is set,
 *  - the profile is inactive + invitation_pending + must_change_password until they accept and
 *    then change the password.
 * If any step fails after the auth user exists, the user is removed again so the invite can be retried.
 */
export async function inviteWithDefaultPassword(admin: SupabaseClient, input: InviteInput) {
  const appUrl = process.env.STAFF_PORTAL_URL || process.env.NEXT_PUBLIC_APP_URL;
  if (!appUrl) throw new Error('Server configuration is missing STAFF_PORTAL_URL');
  const redirectTo = new URL('/auth/callback?next=%2Faccept-invitation', appUrl).toString();

  const { data, error } = await admin.auth.admin.inviteUserByEmail(input.email, {
    redirectTo,
    data: { full_name: input.fullName, source: input.source }
  });
  if (error || !data.user) {
    const msg = (error?.message ?? '').toLowerCase();
    const status = (error as { status?: number } | null)?.status;
    if (msg.includes('already')) throw new Error('A user with this email already exists');
    if (status === 429 || msg.includes('rate limit')) {
      throw new Error('Supabase email limit reached. Its built-in mailer only sends a few emails per hour. Wait about an hour and try again, or connect your own email service (SMTP) in Supabase under Authentication, Emails, SMTP Settings to remove the limit.');
    }
    throw new Error('The invitation email could not be sent: ' + (error?.message || 'unknown error'));
  }
  const userId = data.user.id;

  const rollback = async () => { await admin.auth.admin.deleteUser(userId).catch(() => undefined); };

  // Profile first (the password function only acts on an invited, inactive, unconfirmed account).
  const { error: profileErr } = await admin.from('profiles').upsert({
    id: userId,
    email: input.email,
    full_name: input.fullName,
    role: input.role,
    is_active: false,
    invitation_pending: true,
    must_change_password: true
  });
  if (profileErr) {
    await rollback();
    throw new Error('Could not prepare the staff profile: ' + profileErr.message);
  }

  // NOTE: do NOT use auth.admin.updateUserById({ password }) here. It wipes the pending invitation
  // token, so the link in the email would arrive already dead. This database function only touches
  // the password hash and leaves the invitation intact.
  const { data: pwSet, error: pwErr } = await admin.rpc('set_initial_password', { p_user: userId, p_password: DEFAULT_PASSWORD });
  if (pwErr || pwSet !== true) {
    await rollback();
    throw new Error('Could not set the temporary password' + (pwErr ? ': ' + pwErr.message : ''));
  }

  return data.user;
}
