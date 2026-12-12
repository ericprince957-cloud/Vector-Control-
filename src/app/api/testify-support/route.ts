import { NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { createAdminClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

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
      return NextResponse.json({ message });
    }

    return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 });
  } catch (error) {
    console.error('TESTIFY ONE support bridge error:', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'Support is temporarily unavailable. Please try again.' }, { status: 500 });
  }
}
