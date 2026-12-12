import { NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { createAdminClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

async function notifyFounderOfCustomerMessage(input: {
  messageId: string;
  conversationId: string;
  customerName: string;
  customerEmail: string | null;
  body: string;
}) {
  const apiKey = process.env.RESEND_API_KEY;
  const notificationEmail = process.env.TESTIFY_SUPPORT_NOTIFICATION_EMAIL || 'vectorcodes15@gmail.com';
  if (!apiKey) {
    console.error('TESTIFY support email notification skipped: RESEND_API_KEY is not configured.');
    return;
  }

  const inboxUrl = 'https://control.vectorcodes.com.ng/trust/support';
  const preview = input.body.length > 700 ? input.body.slice(0, 700) + '…' : input.body;
  const text = [
    'A customer has sent a message through TESTIFY ONE live support.',
    '',
    `Customer: ${input.customerName}`,
    `Email: ${input.customerEmail || 'Not provided'}`,
    '',
    'Message:',
    preview,
    '',
    `Conversation ID: ${input.conversationId}`,
    `Open the support inbox: ${inboxUrl}`
  ].join('\\n');
  const htmlEntities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => htmlEntities[char] || char);
  const html = `<div style="font-family:Arial,sans-serif;color:#17243d;line-height:1.6;max-width:600px;margin:auto">
    <div style="background:#17243d;padding:22px 24px;border-radius:12px 12px 0 0;color:#fff">
      <p style="margin:0;color:#f2c94c;font-size:12px;letter-spacing:1px;font-weight:bold">TESTIFY ONE</p>
      <h1 style="font-size:21px;margin:8px 0 0">New live support message</h1>
    </div>
    <div style="padding:24px;border:1px solid #e5e7eb;border-top:0;border-radius:0 0 12px 12px">
      <p>A customer has sent a message through your website live chat.</p>
      <p><strong>Customer:</strong> ${escapeHtml(input.customerName)}<br/>
      <strong>Email:</strong> ${escapeHtml(input.customerEmail || 'Not provided')}</p>
      <div style="background:#f6f7f3;border-left:4px solid #78865a;padding:14px 16px;border-radius:6px;margin:20px 0">
        <p style="margin:0 0 6px;font-size:12px;color:#667085;font-weight:bold">CUSTOMER MESSAGE</p>
        <p style="white-space:pre-wrap;margin:0">${escapeHtml(preview)}</p>
      </div>
      <a href="${inboxUrl}" style="display:inline-block;background:#78865a;color:#fff;text-decoration:none;padding:12px 18px;border-radius:8px;font-weight:bold">Open support inbox</a>
      <p style="font-size:11px;color:#98a2b3;margin-top:22px">Conversation ID: ${input.conversationId}</p>
    </div>
  </div>`;

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': `testify-support-${input.messageId}`
      },
      body: JSON.stringify({
        from: 'TESTIFY ONE <notifications@vectorcodes.com.ng>',
        to: [notificationEmail],
        subject: `New TESTIFY ONE support message from ${input.customerName}`,
        text,
        html,
        tags: [{ name: 'category', value: 'support-notification' }]
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) {
      const detail = await response.text();
      console.error('TESTIFY support email notification failed:', response.status, detail.slice(0, 500));
    }
  } catch (error) {
    console.error('TESTIFY support email notification error:', error instanceof Error ? error.message : error);
  }
}


function authorized(request: Request) {
  const expected = process.env.TESTIFY_SUPPORT_SHARED_SECRET || '';
  const supplied = request.headers.get('x-testify-support-secret') || '';
  if (!expected || !supplied) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(supplied);
  return a.length === b.length && timingSafeEqual(a, b);
}

function validUuid(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export async function POST(request: Request) {
  if (!authorized(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const input = await request.json();
    const action = input?.action;
    const visitorId = input?.visitorId;
    if (!validUuid(visitorId)) return NextResponse.json({ error: 'Invalid visitor session.' }, { status: 400 });
    const supabase = await createAdminClient();

    if (action === 'start') {
      const name = typeof input.name === 'string' ? input.name.trim().slice(0, 120) : '';
      const email = typeof input.email === 'string' ? input.email.trim().slice(0, 254) : '';
      const body = typeof input.message === 'string' ? input.message.trim().slice(0, 2000) : '';
      if (body.length < 1) return NextResponse.json({ error: 'Write a message to start the chat.' }, { status: 400 });
      const { data: conversation, error: createError } = await supabase.from('support_conversations').insert({
        visitor_id: visitorId,
        customer_user_id: typeof input.userId === 'string' ? input.userId.slice(0, 80) : null,
        customer_name: name || 'Website visitor',
        customer_email: email || null,
        subject: 'TESTIFY ONE support'
      }).select('id, status, customer_name, created_at').single();
      if (createError || !conversation) throw createError || new Error('Could not create conversation.');
      const { data: message, error: messageError } = await supabase.from('support_messages').insert({
        conversation_id: conversation.id, sender_type: 'customer', sender_name: conversation.customer_name, body
      }).select('id, sender_type, sender_name, body, created_at').single();
      if (messageError || !message) throw messageError || new Error('Could not save your message.');
      await supabase.from('support_conversations').update({ last_message_at: message.created_at, updated_at: message.created_at }).eq('id', conversation.id);
      await notifyFounderOfCustomerMessage({ messageId: message.id, conversationId: conversation.id, customerName: conversation.customer_name, customerEmail: email || null, body: message.body });
      return NextResponse.json({ conversation, messages: [message] });
    }

    const conversationId = input?.conversationId;
    if (!validUuid(conversationId)) return NextResponse.json({ error: 'Invalid conversation.' }, { status: 400 });
    const { data: conversation, error: lookupError } = await supabase.from('support_conversations')
      .select('id, visitor_id, status, customer_name').eq('id', conversationId).maybeSingle();
    if (lookupError || !conversation || conversation.visitor_id !== visitorId) {
      return NextResponse.json({ error: 'Conversation not found.' }, { status: 404 });
    }

    if (action === 'messages') {
      const { data, error } = await supabase.from('support_messages')
        .select('id, sender_type, sender_name, body, created_at')
        .eq('conversation_id', conversationId).order('created_at', { ascending: true }).limit(100);
      if (error) throw error;
      return NextResponse.json({ conversation: { id: conversation.id, status: conversation.status }, messages: data || [] });
    }

    if (action === 'send') {
      const body = typeof input.message === 'string' ? input.message.trim().slice(0, 2000) : '';
      if (!body) return NextResponse.json({ error: 'Write a message first.' }, { status: 400 });
      if (conversation.status === 'closed') return NextResponse.json({ error: 'This conversation is closed. Start a new chat.' }, { status: 409 });
      const { data: message, error } = await supabase.from('support_messages').insert({
        conversation_id: conversationId, sender_type: 'customer', sender_name: conversation.customer_name, body
      }).select('id, sender_type, sender_name, body, created_at').single();
      if (error || !message) throw error || new Error('Could not send your message.');
      await supabase.from('support_conversations').update({ status: 'open', last_message_at: message.created_at, updated_at: message.created_at }).eq('id', conversationId);
      const { data: customer } = await supabase.from('support_conversations').select('customer_email').eq('id', conversationId).maybeSingle();
      await notifyFounderOfCustomerMessage({ messageId: message.id, conversationId, customerName: conversation.customer_name, customerEmail: customer?.customer_email || null, body: message.body });
      return NextResponse.json({ message });
    }

    return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 });
  } catch (error) {
    console.error('TESTIFY ONE support bridge error:', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'Support is temporarily unavailable. Please try again.' }, { status: 500 });
  }
}
