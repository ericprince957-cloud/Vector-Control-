import { createAdminClient } from '@/lib/supabase/server';

const MAX_ATTEMPTS = 5;
/** Resend's free plan allows 100 emails/day across ALL projects, so chat emails stop at this many a day. */
const DAILY_CAP = Number(process.env.CHAT_EMAIL_DAILY_CAP || 60);

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function renderChatEmail(subject: string, preview: string, link: string) {
  const html = `<!doctype html><html><body style="margin:0;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#18181b">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;padding:28px">
<tr><td style="font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#71717a">Vector Codes · Team chat</td></tr>
<tr><td style="padding-top:10px;font-size:18px;font-weight:700">${esc(subject)}</td></tr>
<tr><td style="padding-top:16px"><div style="background:#f4f4f5;border-radius:12px;padding:14px 16px;font-size:15px;line-height:1.5;white-space:pre-wrap">${esc(preview)}</div></td></tr>
<tr><td style="padding-top:22px"><a href="${esc(link)}" style="display:inline-block;background:#18181b;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 22px;border-radius:999px">Open the message</a></td></tr>
<tr><td style="padding-top:18px;font-size:12px;color:#71717a">Button not working? Copy this link into your browser:<br><span style="word-break:break-all">${esc(link)}</span></td></tr>
<tr><td style="padding-top:18px;font-size:11px;color:#a1a1aa">You get this email because you are on the Vector Codes team.</td></tr>
</table></td></tr></table></body></html>`;
  const text = `${subject}\n\n${preview}\n\nOpen the message: ${link}\n\nYou get this email because you are on the Vector Codes team.`;
  return { html, text };
}

/** Start of "today" in Lagos (UTC+1, no DST) as an ISO instant. */
function lagosDayStartIso() {
  const lagosNow = new Date(Date.now() + 3600_000);
  const startLagosAsUtc = Date.UTC(lagosNow.getUTCFullYear(), lagosNow.getUTCMonth(), lagosNow.getUTCDate());
  return new Date(startLagosAsUtc - 3600_000).toISOString();
}

/**
 * Sends queued team-chat emails (one row per teammate, created by a database trigger when a
 * message is posted). Idempotent and safe to call often: rows are claimed atomically, failures are
 * retried with a back-off, and each row is sent at most once.
 */
export async function dispatchChatEmails(): Promise<{ sent: number; failed: number; skipped?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return { sent: 0, failed: 0, skipped: 'RESEND_API_KEY is not configured' };
  // Chat lives in this app, so links point at it (CHAT_LINK_BASE_URL can override).
  const appUrl = process.env.CHAT_LINK_BASE_URL || process.env.NEXT_PUBLIC_APP_URL || process.env.STAFF_PORTAL_URL;
  if (!appUrl) return { sent: 0, failed: 0, skipped: 'App URL is not configured' };
  const from = process.env.CHAT_EMAIL_FROM || 'Vector Control <noreply@vectorcodes.com.ng>';
  const link = new URL('/chat', appUrl).toString();

  const admin = await createAdminClient();

  const { count: sentToday } = await admin
    .from('chat_email_notifications')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'sent')
    .gte('sent_at', lagosDayStartIso());
  const room = DAILY_CAP - (sentToday ?? 0);
  if (room <= 0) return { sent: 0, failed: 0, skipped: 'Daily chat email cap reached; the rest will go out tomorrow' };

  const { data: claimed, error } = await admin.rpc('claim_chat_emails', { p_limit: Math.min(50, room) });
  if (error) throw new Error('Could not read the chat email queue: ' + error.message);
  const rows = (claimed ?? []) as { id: string; recipient_email: string; subject: string; preview: string; attempt_count: number }[];
  if (!rows.length) return { sent: 0, failed: 0 };

  let sent = 0;
  let failed = 0;
  const attempts = new Map(rows.map((r) => [r.id, r.attempt_count]));
  const markFailed = async (ids: string[], message: string) => {
    for (const id of ids) {
      const n = attempts.get(id) ?? 1;
      await admin.from('chat_email_notifications').update({
        status: n >= MAX_ATTEMPTS ? 'failed' : 'pending',
        locked_at: null,
        last_error: message.slice(0, 500),
        next_attempt_at: new Date(Date.now() + n * 5 * 60_000).toISOString()
      }).eq('id', id);
      failed += 1;
    }
  };

  try {
    const res = await fetch('https://api.resend.com/emails/batch', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(rows.map((r) => {
        const { html, text } = renderChatEmail(r.subject, r.preview, link);
        return { from, to: [r.recipient_email], subject: r.subject, html, text };
      }))
    });
    if (!res.ok) {
      await markFailed(rows.map((r) => r.id), `Resend ${res.status}: ${await res.text().catch(() => '')}`);
    } else {
      await admin.from('chat_email_notifications').update({ status: 'sent', sent_at: new Date().toISOString(), locked_at: null, last_error: null }).in('id', rows.map((r) => r.id));
      sent = rows.length;
    }
  } catch (e) {
    await markFailed(rows.map((r) => r.id), e instanceof Error ? e.message : 'Network error');
  }
  return { sent, failed };
}
