import { createHash, randomBytes, randomInt } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';

type InviteInput = {
  email: string;
  fullName: string;
  role: 'staff' | 'admin';
  source: string;
};

const hashCode = (code: string) => createHash('sha256').update(code).digest('hex');
const escapeHtml = (value: string) => value.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');

export async function inviteWithActivationCode(admin: SupabaseClient, input: InviteInput) {
  const appUrl = (process.env.CONTROL_PANEL_URL || 'https://control.vectorcodes.com.ng').replace(/\/$/,'');
  const resendKey = process.env.RESEND_API_KEY;
  if (!resendKey) throw new Error('RESEND_API_KEY is missing. Configure Resend before sending staff invitations.');
  const from = process.env.CHAT_EMAIL_FROM || 'Vector Control <noreply@vectorcodes.com.ng>';
  // Supabase Auth enforces a 72-byte maximum password length. This is a
  // cryptographically random, unshared bootstrap password; the invitee replaces it.
  const temporaryPassword = randomBytes(32).toString('base64url');
  const { data, error } = await admin.auth.admin.createUser({
    email: input.email,
    password: temporaryPassword,
    email_confirm: true,
    user_metadata: { full_name: input.fullName, source: input.source }
  });
  if (error || !data.user) {
    const message = (error?.message || 'Unknown authentication error').toLowerCase();
    if (message.includes('already')) throw new Error('A user with this email already exists.');
    throw new Error('Could not create the staff login: ' + (error?.message || 'unknown error'));
  }
  const userId = data.user.id;
  const rollback = async () => { await admin.auth.admin.deleteUser(userId).catch(() => undefined); };

  const { error: profileError } = await admin.from('profiles').upsert({
    id: userId, email: input.email, full_name: input.fullName, role: input.role,
    is_active: false, invitation_pending: true, must_change_password: true
  });
  if (profileError) {
    await rollback();
    throw new Error('Could not prepare the staff profile: ' + profileError.message);
  }

  const code = String(randomInt(0, 100_000_000)).padStart(8, '0');
  const { error: codeError } = await admin.from('staff_invitation_codes').insert({
    user_id: userId, email: input.email, code_hash: hashCode(code),
    expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString()
  });
  if (codeError) {
    await rollback();
    throw new Error('Could not create the secure invitation code: ' + codeError.message);
  }

  const link = appUrl + '/activate?email=' + encodeURIComponent(input.email);
  const name = escapeHtml(input.fullName || input.email);
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + resendKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from, to: [input.email], subject: 'Your Vector Control access code',
      text: 'Hello ' + input.fullName + ',\n\nYou have been invited to Vector Control. Open the control panel link: ' + link + '\n\nYour one-time activation code is: ' + code + '\nIt expires in 30 minutes. Enter the code and create your password. You do not need to accept an invitation email.\n\nVector Codes',
      html: '<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:28px;color:#18181b"><p style="font-size:12px;letter-spacing:2px;color:#9a7b24">VECTOR CODES · VECTOR CONTROL</p><h2>Hello ' + name + ',</h2><p>You have been invited to access the Vector Control workspace.</p><p>Open the control panel and enter this one-time activation code:</p><div style="font-size:30px;font-weight:700;letter-spacing:8px;background:#f4f4f5;padding:18px;text-align:center;border-radius:12px">' + code + '</div><p>This code expires in <b>30 minutes</b> and can only be used once.</p><p><a href="' + escapeHtml(link) + '" style="display:inline-block;background:#d4af37;color:#111;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:700">Open Vector Control</a></p><p style="font-size:12px;color:#71717a">You do not need to accept an invitation. Verify your code and create your own password directly in the control panel. If you were not expecting this email, you can ignore it.</p></div>'
    })
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    await rollback();
    throw new Error('The account was not created because the invitation email could not be sent. ' + (detail.slice(0, 240) || 'Resend returned an error.'));
  }
  return data.user;
}
