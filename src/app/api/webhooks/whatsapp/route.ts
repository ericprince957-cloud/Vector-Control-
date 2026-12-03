import { createHmac, timingSafeEqual } from 'node:crypto';
import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

function safeEqual(a: string, b: string) {
  const aBuffer = Buffer.from(a);
  const bBuffer = Buffer.from(b);
  return aBuffer.length === bBuffer.length && timingSafeEqual(aBuffer, bBuffer);
}

// Meta calls this GET endpoint when you click "Verify and Save".
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const mode = params.get('hub.mode');
  const token = params.get('hub.verify_token');
  const challenge = params.get('hub.challenge');
  const expectedToken = process.env.WHATSAPP_VERIFY_TOKEN;

  if (!expectedToken) {
    return NextResponse.json({ error: 'Webhook verify token is not configured.' }, { status: 500 });
  }

  if (mode === 'subscribe' && token && safeEqual(token, expectedToken) && challenge) {
    return new Response(challenge, {
      status: 200,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }

  return NextResponse.json({ error: 'Webhook verification failed.' }, { status: 403 });
}

// Meta sends webhook notifications here after the callback is subscribed.
// Signature verification is enabled; event processing will be added next.
export async function POST(request: NextRequest) {
  const appSecret = process.env.WHATSAPP_APP_SECRET;
  const signature = request.headers.get('x-hub-signature-256');

  if (!appSecret || !signature?.startsWith('sha256=')) {
    return NextResponse.json({ error: 'Webhook signature configuration is missing.' }, { status: 401 });
  }

  const rawBody = await request.text();
  const expectedSignature = 'sha256=' + createHmac('sha256', appSecret).update(rawBody).digest('hex');

  if (!safeEqual(signature, expectedSignature)) {
    return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 401 });
  }

  // Acknowledge valid Meta events. Message persistence and inbox processing are the next step.
  return NextResponse.json({ received: true }, { status: 200 });
}
