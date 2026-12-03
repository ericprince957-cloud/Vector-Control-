import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = searchParams.get('next');

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // Invitation link from the person's email: accepting it activates the account.
      // They are then signed out and sign in themselves with the temporary password.
      if (next === '/accept-invitation') {
        const { error: acceptError } = await supabase.rpc('accept_staff_invitation' as never);
        await supabase.auth.signOut();
        if (acceptError) {
          return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent('This invitation could not be accepted. It may have already been used. Ask the founder to invite you again.')}`);
        }
        return NextResponse.redirect(`${origin}/login?accepted=1`);
      }
      const destination = next && next.startsWith('/') && !next.startsWith('//') ? next : '/overview';
      return NextResponse.redirect(new URL(destination, origin));
    }
  }
  return NextResponse.redirect(`${origin}/login?error=Could not complete authentication`);
}
