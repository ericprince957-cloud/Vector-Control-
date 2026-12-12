'use server';

import { revalidatePath } from 'next/cache';
import { requireProfile } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/server';

export async function getTestifySupportInbox() {
  const profile = await requireProfile();
  if (!['founder', 'admin'].includes(profile.role)) throw new Error('You do not have access to the support inbox.');
  const supabase = await createAdminClient();
  const { data, error } = await supabase.from('support_conversations')
    .select('id, customer_name, customer_email, subject, status, last_message_at, created_at')
    .order('last_message_at', { ascending: false }).limit(100);
  if (error) throw new Error(error.message);
  return data || [];
}

export async function getTestifySupportMessages(conversationId: string) {
  const profile = await requireProfile();
  if (!['founder', 'admin'].includes(profile.role)) throw new Error('You do not have access to the support inbox.');
  if (!/^[0-9a-f-]{36}$/i.test(conversationId)) throw new Error('Invalid conversation.');
  const supabase = await createAdminClient();
  const { data, error } = await supabase.from('support_messages')
    .select('id, sender_type, sender_name, body, created_at')
    .eq('conversation_id', conversationId).order('created_at', { ascending: true }).limit(200);
  if (error) throw new Error(error.message);
  return data || [];
}

export async function replyToTestifySupport(conversationId: string, body: string) {
  const profile = await requireProfile();
  if (!['founder', 'admin'].includes(profile.role)) throw new Error('You do not have access to the support inbox.');
  const messageBody = body.trim();
  if (!/^[0-9a-f-]{36}$/i.test(conversationId) || !messageBody || messageBody.length > 2000) throw new Error('Check the conversation and message.');
  const supabase = await createAdminClient();
  const { data: conversation } = await supabase.from('support_conversations').select('id, status').eq('id', conversationId).maybeSingle();
  if (!conversation) throw new Error('Conversation not found.');
  const { error } = await supabase.from('support_messages').insert({
    conversation_id: conversationId, sender_type: 'support', sender_name: profile.full_name || 'TESTIFY ONE Support',
    control_sender_id: profile.id, body: messageBody
  });
  if (error) throw new Error(error.message);
  await supabase.from('support_conversations').update({ status: 'pending', last_message_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq('id', conversationId);
  revalidatePath('/support-inbox');
}

export async function updateTestifySupportStatus(conversationId: string, status: 'open' | 'pending' | 'closed') {
  const profile = await requireProfile();
  if (!['founder', 'admin'].includes(profile.role)) throw new Error('You do not have access to the support inbox.');
  if (!/^[0-9a-f-]{36}$/i.test(conversationId)) throw new Error('Invalid conversation.');
  const supabase = await createAdminClient();
  const { error } = await supabase.from('support_conversations').update({ status, updated_at: new Date().toISOString() }).eq('id', conversationId);
  if (error) throw new Error(error.message);
  revalidatePath('/support-inbox');
}
