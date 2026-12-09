import { NextResponse } from 'next/server';
import { requireFounderForAction } from '@/lib/auth';
import { createTrustAdminClient } from '@/lib/trust/admin';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const profile = await requireFounderForAction();
    const body = await request.json();
    const badgeId = typeof body.badgeId === 'string' ? body.badgeId : '';
    const action = body.action;
    const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
    if (!/^[0-9a-f-]{36}$/i.test(badgeId)) {
      return NextResponse.json({ error: 'Invalid badge identifier.' }, { status: 400 });
    }
    if (!['revoke', 'update_expiry'].includes(action)) {
      return NextResponse.json({ error: 'Choose a valid badge action.' }, { status: 400 });
    }
    if (action === 'revoke' && !reason) {
      return NextResponse.json({ error: 'A revocation reason is required.' }, { status: 400 });
    }

    let expiresAt: string | null = null;
    if (action === 'update_expiry' && typeof body.expiresAt === 'string' && body.expiresAt) {
      const parsed = new Date(`${body.expiresAt}T23:59:59.000Z`);
      if (!Number.isFinite(parsed.getTime()) || parsed <= new Date()) {
        return NextResponse.json({ error: 'Choose a future expiry date or leave it blank for no expiry.' }, { status: 400 });
      }
      expiresAt = parsed.toISOString();
    }

    const supabase = createTrustAdminClient();
    const { data, error } = await supabase.rpc('admin_manage_verification_badge', {
      p_badge_id: badgeId,
      p_action: action,
      p_reason: reason || null,
      p_expires_at: expiresAt,
      p_actor_email: profile.email,
      p_actor_id: profile.id
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json(data);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to update this badge.';
    const status = message.toLowerCase().includes('founder') || message.toLowerCase().includes('authenticated') ? 403 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
