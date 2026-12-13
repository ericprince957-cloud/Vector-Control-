import type { CookieOptions } from '@supabase/ssr';
import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

const PUBLIC_PATHS = ['/login', '/reset-password', '/set-password', '/auth', '/careers'];

export async function middleware(request: NextRequest) {
  // Meta must reach the WhatsApp webhook without a Supabase login session.
  // The overdue-task cron call is authenticated by its own bearer secret inside the route.
  // TESTIFY ONE's server calls the support bridge with a shared secret, which the route checks.
  if (['/api/webhooks/whatsapp', '/api/cron/overdue-tasks', '/api/testify-support'].includes(request.nextUrl.pathname)) {
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet: { name: string; value: string; options: CookieOptions }[]) => {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        }
      }
    }
  );

  const {
    data: { user }
  } = await supabase.auth.getUser();

  const isPublic = PUBLIC_PATHS.some((p) => request.nextUrl.pathname.startsWith(p));

  // Unauthenticated users may only see public paths.
  if (!user && !isPublic) {
    const url = request.nextUrl.clone();
    const wanted = request.nextUrl.pathname + request.nextUrl.search;
    url.pathname = '/login';
    url.search = '';
    if (wanted !== '/' && wanted.startsWith('/') && !wanted.startsWith('//')) url.searchParams.set('next', wanted);
    return NextResponse.redirect(url);
  }

  // Authenticated users are bounced off /login to the app.
  // NOTE: inactive-user handling is NOT done here — the middleware cannot see
  // profile rows reliably. Inactive authenticated users are sent to
  // /access-denied by requireProfile() in the app layout, which avoids the
  // previous redirect loop (middleware → /login → middleware).
  if (user && request.nextUrl.pathname === '/login') {
    const url = request.nextUrl.clone();
    url.pathname = '/overview';
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|offline.html|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)']
};
