import { NextResponse } from 'next/server';
import { requireFounderForAction } from '@/lib/auth';
import { createTrustAdminClient } from '@/lib/trust/admin';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const profile = await requireFounderForAction();
    const body = await request.json();
    const requestId = typeof body.requestId === 'string' ? body.requestId : '';
    const decision = body.decision;
    const notes = typeof body.notes === 'string' ? body.notes.trim() : '';
    const scopeSummary = typeof body.scopeSummary === 'string' ? body.scopeSummary.trim() : '';
    let expiresAt: string | null = null;
    if (typeof body.expiresAt === 'string' && body.expiresAt) {
      const parsedExpiry = new Date(body.expiresAt);
      if (!Number.isFinite(parsedExpiry.getTime())) return NextResponse.json({ error: 'Choose a valid badge expiry date.' }, { status: 400 });
      expiresAt = parsedExpiry.toISOString();
    }

    if (!/^[0-9a-f-]{36}$/i.test(requestId)) return NextResponse.json({ error: 'Invalid request identifier.' }, { status: 400 });
    if (!['approved','rejected','request_more_information'].includes(decision)) return NextResponse.json({ error: 'Choose a valid review decision.' }, { status: 400 });
    if (decision !== 'approved' && !notes) return NextResponse.json({ error: 'A reason or instructions are required.' }, { status: 400 });
    if (decision === 'approved' && !scopeSummary) return NextResponse.json({ error: 'Verification scope is required before issuing a badge.' }, { status: 400 });

    const supabase = createTrustAdminClient();
    const { data: requestRecord, error: requestError } = await supabase
      .from('verification_requests')
      .select('requester_id')
      .eq('id', requestId)
      .single();
    if (requestError || !requestRecord) return NextResponse.json({ error: 'Verification request not found.' }, { status: 404 });

    const { data: applicant, error: applicantError } = await supabase.auth.admin.getUserById(requestRecord.requester_id);
    if (applicantError) return NextResponse.json({ error: 'Unable to verify the applicant identity.' }, { status: 502 });
    const requesterEmail = applicant.user?.email || '';
    if (requesterEmail && requesterEmail.toLowerCase() === profile.email.toLowerCase()) {
      return NextResponse.json({ error: 'You cannot review a request submitted using your own email address.' }, { status: 403 });
    }

    if (decision === 'approved') {
      const { count, error: evidenceError } = await supabase
        .from('verification_evidence')
        .select('id', { count: 'exact', head: true })
        .eq('request_id', requestId);
      if (evidenceError) return NextResponse.json({ error: 'Unable to confirm submitted evidence.' }, { status: 502 });
      if (!count) return NextResponse.json({ error: 'This request has no uploaded evidence. Ask the applicant to submit evidence before approval.' }, { status: 400 });
    }

    const { data, error } = await supabase.rpc('admin_review_verification_request', {
      p_request_id: requestId,
      p_requester_email: requesterEmail,
      p_decision: decision,
      p_notes: notes || null,
      p_reviewer_email: profile.email,
      p_reviewer_name: profile.full_name || profile.email,
      p_control_actor_id: profile.id,
      p_scope_summary: scopeSummary || null,
      p_expires_at: expiresAt
    });

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json(data);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to record this review.';
    const status = message.toLowerCase().includes('authenticated') || message.toLowerCase().includes('founder') ? 403 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
