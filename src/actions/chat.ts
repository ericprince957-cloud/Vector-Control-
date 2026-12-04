'use server';

import { getProfile } from '@/lib/auth';
import { dispatchChatEmails } from '@/lib/chat-email';

/**
 * Called by the chat right after a message is posted. The database has already queued one email per
 * teammate; this sends them. Never throws into the UI: chat must keep working if email is down.
 */
export async function notifyChatEmails(): Promise<void> {
  try {
    const profile = await getProfile();
    if (!profile || !profile.is_active) return;
    await dispatchChatEmails();
  } catch (e) {
    console.error('chat email dispatch failed', e instanceof Error ? e.message : e);
  }
}
