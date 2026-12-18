'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireFounderForAction } from '@/lib/auth';
import { createTrustAdminClient } from '@/lib/trust/admin';

type PilotApplicant = { id: string; name: string; business: string; email: string };

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char] || char);
}

async function sendPilotAccessEmail(application: Pick<PilotApplicant, 'name' | 'business' | 'email'>) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error('Email service is not configured.');

  const supabase = createTrustAdminClient();
  const { data: usersData, error: usersError } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (usersError) throw new Error('Could not check the applicant account status.');

  const existingUser = usersData.users.find((user) => user.email?.toLowerCase() === application.email.toLowerCase());
  const linkType = existingUser ? 'magiclink' : 'invite';
  const { data: linkData, error: linkError } = await supabase.auth.admin.generateLink({
    type: linkType,
    email: application.email,
    options: {
      redirectTo: 'https://www.testifyone.com.ng/auth?next=%2Fdashboard',
      data: { full_name: application.name }
    }
  });

  if (linkError || !linkData.properties?.action_link) {
    console.error('[TESTIFY ONE pilot access link]', linkError?.message || 'No action link returned');
    throw new Error('Could not generate a secure account access link.');
  }

  const name = escapeHtml(application.name);
  const business = escapeHtml(application.business);
  const accessLink = escapeHtml(linkData.properties.action_link);
  const isExisting = Boolean(existingUser);

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: 'TESTIFY ONE <hello@vectorcodes.com.ng>',
      to: [application.email],
      subject: 'Your TESTIFY ONE pilot account is ready',
      html: `<!doctype html><html><body style="margin:0;background:#f5f6f2;padding:32px 16px;font-family:Arial,sans-serif;color:#172033"><div style="max-width:600px;margin:auto;background:#fff;border:1px solid #e5e7eb;border-radius:14px;padding:32px"><p style="font-size:12px;font-weight:bold;letter-spacing:2px;color:#64748b">TESTIFY ONE · FOUNDING PILOT</p><h1 style="font-size:26px;margin:18px 0 12px">Welcome, ${name}.</h1><p style="font-size:15px;line-height:1.7">Your Founding Pilot application for <strong>${business}</strong> has been approved. Your pilot account is ready.</p><p style="font-size:15px;line-height:1.7">${isExisting ? 'Use the secure sign-in link below to open your existing TESTIFY ONE account.' : 'Use the secure invitation link below to activate your TESTIFY ONE account and sign in.'}</p><p style="margin:28px 0"><a href="${accessLink}" style="display:inline-block;background:#172033;color:#fff;text-decoration:none;padding:14px 22px;border-radius:8px;font-weight:bold">Open my pilot account</a></p><p style="font-size:13px;line-height:1.6;color:#64748b">This is a private, one-time link. If it expires, visit <a href="https://www.testifyone.com.ng/auth">the login page</a> and use Forgot password or contact our team.</p><p style="font-size:13px;line-height:1.6;color:#64748b">If you did not apply for this programme, please contact hello@vectorcodes.com.ng.</p><p style="font-size:13px;color:#64748b;margin-top:28px">TESTIFY ONE<br/>A product by Vector Codes</p></div></body></html>`,
      text: `Hello ${application.name},\n\nYour TESTIFY ONE Founding Pilot application for ${application.business} has been approved.\n\nOpen your pilot account using this secure one-time link:\n${linkData.properties.action_link}\n\nIf the link expires, visit https://www.testifyone.com.ng/auth and use Forgot password, or contact hello@vectorcodes.com.ng.\n\nTESTIFY ONE — A product by Vector Codes`
    })
  });
  if (!response.ok) throw new Error(`Resend rejected the email (HTTP ${response.status}).`);
}

async function sendPilotRejectionEmail(application: Pick<PilotApplicant, 'name' | 'business' | 'email'>, note: string) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error('Email service is not configured.');
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: 'TESTIFY ONE <hello@vectorcodes.com.ng>',
      to: [application.email],
      subject: 'An update on your TESTIFY ONE Founding Pilot application',
      text: `Hello ${application.name},\n\nThank you for applying to the TESTIFY ONE Founding Pilot Programme. After reviewing your application for ${application.business}, we are unable to approve it for the pilot at this time.\n\nReview note: ${note}\n\nIf you have questions, contact hello@vectorcodes.com.ng.\n\nTESTIFY ONE — A product by Vector Codes`
    })
  });
  if (!response.ok) throw new Error(`Resend rejected the email (HTTP ${response.status}).`);
}

export async function reviewTestifyPilotApplication(formData: FormData) {
  const founder = await requireFounderForAction();
  const id = String(formData.get('id') || '').trim();
  const status = String(formData.get('status') || '');
  const note = String(formData.get('note') || '').trim();

  if (!/^[0-9a-f-]{36}$/i.test(id) || !['approved', 'rejected'].includes(status)) redirect('/trust/pilot-applications?result=invalid');
  if (status === 'rejected' && !note) redirect('/trust/pilot-applications?result=reason-required');
  if (note.length > 1500) redirect('/trust/pilot-applications?result=note-too-long');

  const supabase = createTrustAdminClient();
  const { data: application, error: lookupError } = await supabase
    .from('pilot_applications').select('id,name,business,email')
    .eq('id', id).eq('status', 'pending').maybeSingle();
  if (lookupError || !application) redirect('/trust/pilot-applications?result=already-reviewed');

  const { data: updated, error } = await supabase.from('pilot_applications').update({
    status,
    review_note: note || null,
    reviewed_by_email: founder.email,
    reviewed_by_name: founder.full_name || founder.email,
    reviewed_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  }).eq('id', id).eq('status', 'pending').select('id').maybeSingle();

  if (error || !updated) redirect('/trust/pilot-applications?result=save-failed');
  revalidatePath('/trust/pilot-applications');
  revalidatePath('/trust/overview');

  if (status === 'rejected') {
    let sent = false;
    try {
      await sendPilotRejectionEmail(application, note);
      sent = true;
    } catch (error) {
      console.error('[TESTIFY ONE pilot rejection email]', error);
    }
    redirect(sent ? '/trust/pilot-applications?result=rejected-email-sent' : '/trust/pilot-applications?result=rejected-email-failed');
  }

  let accessSent = false;
  try {
    await sendPilotAccessEmail(application);
    accessSent = true;
  } catch (error) {
    console.error('[TESTIFY ONE pilot access email]', error);
  }
  redirect(accessSent ? '/trust/pilot-applications?result=approved-access-sent' : '/trust/pilot-applications?result=approved-access-failed');
}

export async function resendTestifyPilotAccess(formData: FormData) {
  await requireFounderForAction();
  const id = String(formData.get('id') || '').trim();
  if (!/^[0-9a-f-]{36}$/i.test(id)) redirect('/trust/pilot-applications?result=invalid');

  const supabase = createTrustAdminClient();
  const { data: application, error } = await supabase.from('pilot_applications')
    .select('id,name,business,email').eq('id', id).eq('status', 'approved').maybeSingle();

  if (error || !application) redirect('/trust/pilot-applications?result=not-approved');

  let accessSent = false;
  try {
    await sendPilotAccessEmail(application);
    accessSent = true;
  } catch (error) {
    console.error('[TESTIFY ONE pilot access resend]', error);
  }
  revalidatePath('/trust/pilot-applications');
  redirect(accessSent ? '/trust/pilot-applications?result=access-resent' : '/trust/pilot-applications?result=access-resend-failed');
}
