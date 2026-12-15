'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireFounderForAction } from '@/lib/auth';
import { createTrustAdminClient } from '@/lib/trust/admin';

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char] || char);
}

async function sendPilotApprovalEmail(application: { name: string; business: string; email: string }) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error('Email service is not configured.');
  const name = escapeHtml(application.name);
  const business = escapeHtml(application.business);
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: 'TESTIFY ONE <hello@vectorcodes.com.ng>',
      to: [application.email],
      subject: 'Your TESTIFY ONE Founding Pilot application is approved',
      html: `<!doctype html><html><body style="margin:0;background:#f5f6f2;padding:32px 16px;font-family:Arial,sans-serif;color:#172033"><div style="max-width:600px;margin:auto;background:#fff;border:1px solid #e5e7eb;border-radius:14px;padding:32px"><p style="font-size:12px;font-weight:bold;letter-spacing:2px;color:#64748b">TESTIFY ONE · FOUNDING PILOT</p><h1 style="font-size:26px;margin:18px 0 12px">You're approved, ${name}.</h1><p style="font-size:15px;line-height:1.7">We're pleased to confirm that your application for the TESTIFY ONE Founding Pilot Programme has been approved.</p><p style="font-size:15px;line-height:1.7">Applicant / organisation: <strong>${business}</strong></p><p style="font-size:15px;line-height:1.7">Thank you for helping us improve a more reliable way to verify identities, documents, businesses and credentials. Our team will follow up with the next steps for your pilot participation.</p><p style="margin:28px 0"><a href="https://www.testifyone.com.ng/" style="display:inline-block;background:#172033;color:#fff;text-decoration:none;padding:13px 20px;border-radius:8px;font-weight:bold">Visit TESTIFY ONE</a></p><p style="font-size:13px;line-height:1.6;color:#64748b">Questions? Reply to this email or contact hello@vectorcodes.com.ng.</p><p style="font-size:13px;color:#64748b;margin-top:28px">TESTIFY ONE<br/>A product by Vector Codes</p></div></body></html>`,
      text: `Hello ${application.name},\n\nYour application for the TESTIFY ONE Founding Pilot Programme has been approved.\n\nApplicant / organisation: ${application.business}\n\nOur team will follow up with the next steps for your pilot participation.\n\nVisit https://www.testifyone.com.ng/\n\nTESTIFY ONE — A product by Vector Codes\nhello@vectorcodes.com.ng`
    })
  });
  if (!response.ok) throw new Error(`Resend rejected the email (HTTP ${response.status}).`);
}

async function sendPilotRejectionEmail(application: { name: string; business: string; email: string }, note: string) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error('Email service is not configured.');
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: 'TESTIFY ONE <hello@vectorcodes.com.ng>',
      to: [application.email],
      subject: 'An update on your TESTIFY ONE Founding Pilot application',
      text: `Hello ${application.name},\\n\\nThank you for applying to the TESTIFY ONE Founding Pilot Programme. After reviewing your application for ${application.business}, we are unable to approve it for the pilot at this time.\\n\\nReview note: ${note}\\n\\nIf you have questions, contact hello@vectorcodes.com.ng.\\n\\nTESTIFY ONE — A product by Vector Codes`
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
    let rejectionEmailSent = false;
    try {
      await sendPilotRejectionEmail(application, note);
      rejectionEmailSent = true;
    } catch (error) {
      console.error('[TESTIFY ONE pilot rejection email]', error);
    }
    redirect(rejectionEmailSent ? '/trust/pilot-applications?result=rejected-email-sent' : '/trust/pilot-applications?result=rejected-email-failed');
  }
  let emailSent = false;
  try {
    await sendPilotApprovalEmail(application);
    emailSent = true;
  } catch (error) {
    console.error('[TESTIFY ONE pilot approval email]', error);
  }
  if (emailSent) redirect('/trust/pilot-applications?result=approved-email-sent');
  redirect('/trust/pilot-applications?result=approved-email-failed');
}
