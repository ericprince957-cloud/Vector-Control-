import { createAdminClient } from '@/lib/supabase/server';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

type OverdueTask = { id: string; title: string; priority: string | null; due_at: string; assignee: string };

const lagosWhen = (iso: string) =>
  new Date(iso).toLocaleString('en-NG', { timeZone: 'Africa/Lagos', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

export function renderOverdueEmail(tasks: OverdueTask[], link: string) {
  const n = tasks.length;
  const subject = n === 1 ? `Overdue task: ${tasks[0].title}` : `${n} tasks are now overdue`;
  const rows = tasks.map((t) => `<tr><td style="padding:12px 0;border-top:1px solid #e4e4e7">
<div style="font-size:15px;font-weight:700">${esc(t.title)}</div>
<div style="font-size:12px;color:#71717a;margin-top:3px">Due ${esc(lagosWhen(t.due_at))} · ${esc(t.assignee)}${t.priority ? ` · ${esc(t.priority)} priority` : ''}</div></td></tr>`).join('');
  const html = `<!doctype html><html><body style="margin:0;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#18181b">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:540px;background:#ffffff;border-radius:16px;padding:28px">
<tr><td style="font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#71717a">Vector Codes · Checklist</td></tr>
<tr><td style="padding-top:10px;font-size:20px;font-weight:700;color:#b91c1c">${n === 1 ? '1 task is overdue' : `${n} tasks are overdue`}</td></tr>
<tr><td style="padding-top:10px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table></td></tr>
<tr><td style="padding-top:20px"><a href="${esc(link)}" style="display:inline-block;background:#18181b;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 22px;border-radius:999px">Open overdue tasks</a></td></tr>
<tr><td style="padding-top:18px;font-size:12px;color:#71717a">Button not working? Copy this link into your browser:<br><span style="word-break:break-all">${esc(link)}</span></td></tr>
<tr><td style="padding-top:16px;font-size:11px;color:#a1a1aa">You get this once for each task that goes past its due time.</td></tr>
</table></td></tr></table></body></html>`;
  const text = `${n === 1 ? '1 task is overdue' : `${n} tasks are overdue`}\n\n${tasks.map((t) => `- ${t.title} (due ${lagosWhen(t.due_at)}, ${t.assignee})`).join('\n')}\n\nOpen overdue tasks: ${link}`;
  return { subject, html, text };
}

/**
 * Emails the founder(s) about tasks that have just gone overdue. Each (task, due date) is reported
 * exactly once: rows are CLAIMED in task_overdue_notifications first (atomic), then emailed; if the
 * email fails the claim is released so the next run retries.
 */
export async function notifyOverdueTasks(): Promise<{ notified: number; skipped?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return { notified: 0, skipped: 'RESEND_API_KEY is not configured' };
  const appUrl = process.env.CHAT_LINK_BASE_URL || process.env.NEXT_PUBLIC_APP_URL;
  if (!appUrl) return { notified: 0, skipped: 'App URL is not configured' };
  const from = process.env.CHAT_EMAIL_FROM || 'Vector Control <noreply@vectorcodes.com.ng>';
  const link = new URL('/tasks?overdue=1', appUrl).toString();

  const admin = await createAdminClient();
  const nowIso = new Date().toISOString();

  const { data: due, error } = await admin
    .from('tasks')
    .select('id, title, priority, due_at, assigned:profiles!tasks_assigned_to_fkey(full_name, email)')
    .in('status', ['todo', 'in_progress'])
    .not('due_at', 'is', null)
    .lt('due_at', nowIso)
    .order('due_at', { ascending: true })
    .limit(100);
  if (error) throw new Error('Could not read tasks: ' + error.message);
  if (!due?.length) return { notified: 0 };

  const { data: already } = await admin.from('task_overdue_notifications').select('task_id, due_at').in('task_id', due.map((t) => t.id));
  const seen = new Set((already ?? []).map((r) => `${r.task_id}|${new Date(r.due_at).getTime()}`));
  const fresh = due.filter((t) => !seen.has(`${t.id}|${new Date(t.due_at as string).getTime()}`));
  if (!fresh.length) return { notified: 0 };

  // Claim first so two simultaneous runs never email the same task twice.
  const { data: claimed, error: claimError } = await admin
    .from('task_overdue_notifications')
    .upsert(fresh.map((t) => ({ task_id: t.id, due_at: t.due_at as string })), { onConflict: 'task_id,due_at', ignoreDuplicates: true })
    .select('task_id, due_at');
  if (claimError) throw new Error('Could not record overdue tasks: ' + claimError.message);
  const claimedIds = new Set((claimed ?? []).map((r) => r.task_id));
  const toSend = fresh.filter((t) => claimedIds.has(t.id));
  if (!toSend.length) return { notified: 0 };

  const release = async () => {
    for (const t of toSend) await admin.from('task_overdue_notifications').delete().eq('task_id', t.id).eq('due_at', t.due_at as string);
  };

  const { data: founders } = await admin.from('profiles').select('email').eq('role', 'founder').eq('is_active', true);
  const to = (founders ?? []).map((f) => f.email).filter((e): e is string => Boolean(e));
  if (!to.length) { await release(); return { notified: 0, skipped: 'No active founder email' }; }

  const items: OverdueTask[] = toSend.map((t) => {
    const a = (Array.isArray(t.assigned) ? t.assigned[0] : t.assigned) as { full_name: string | null; email: string | null } | null;
    return { id: t.id, title: t.title, priority: t.priority, due_at: t.due_at as string, assignee: a ? (a.full_name || a.email || 'Assigned') : 'Unassigned' };
  });
  const { subject, html, text } = renderOverdueEmail(items, link);

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to, subject, html, text })
    });
    if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text().catch(() => '')).slice(0, 300)}`);
  } catch (e) {
    await release();
    throw e instanceof Error ? e : new Error('Email failed');
  }
  return { notified: toSend.length };
}

let lastCheck = 0;
/** Cheap throttle for page-load triggers: at most one check per instance every 5 minutes. */
export async function notifyOverdueTasksThrottled() {
  if (Date.now() - lastCheck < 5 * 60_000) return;
  lastCheck = Date.now();
  try {
    await notifyOverdueTasks();
  } catch (e) {
    console.error('overdue task email failed', e instanceof Error ? e.message : e);
  }
}
