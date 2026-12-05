'use server';

import { revalidatePath } from 'next/cache';
import { createClient, createAdminClient } from '@/lib/supabase/server';
import { requireProfile } from '@/lib/auth';

export async function notifyPrivateChatEmails() {
  try {
    const admin = await createAdminClient();
    const { data: rows } = await admin.from('staff_private_email_queue')
      .select('id,recipient_email,subject,preview')
      .eq('status','pending').order('created_at',{ascending:true}).limit(20);
    if (!rows?.length || !process.env.RESEND_API_KEY) return;
    const base = process.env.CHAT_LINK_BASE_URL || process.env.NEXT_PUBLIC_APP_URL || process.env.STAFF_PORTAL_URL || 'https://control.vectorcodes.com.ng';
    const from = process.env.CHAT_EMAIL_FROM || 'Vector Control <noreply@vectorcodes.com.ng>';
    const esc = (v:string) => v.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    const result = await fetch('https://api.resend.com/emails/batch',{
      method:'POST',
      headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json'},
      body:JSON.stringify(rows.map((r:any)=> {
        const link = base.replace(/\/$/,'') + '/private-chat';
        return {from,to:[r.recipient_email],subject:r.subject,
          html:'<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;color:#18181b"><p style="font-size:12px;color:#9a7b24">VECTOR CODES · PRIVATE MESSAGE</p><h2>'+esc(r.subject)+'</h2><p style="white-space:pre-wrap;background:#f4f4f5;padding:16px;border-radius:10px">'+esc(r.preview)+'</p><p><a href="'+esc(link)+'">Open private chat</a></p></div>',
          text:r.subject+'\n\n'+r.preview+'\n\n'+link};
      }))
    });
    if (result.ok) await admin.from('staff_private_email_queue').update({status:'sent',sent_at:new Date().toISOString()}).in('id',rows.map((r:any)=>r.id));
    else await admin.from('staff_private_email_queue').update({status:'failed'}).in('id',rows.map((r:any)=>r.id));
  } catch (error) { console.error('Private chat email dispatch failed',error); }
}

export async function markPrivateMessagesRead(staffId: string) {
  const profile = await requireProfile();
  if (profile.role === 'admin') throw new Error('Private founder messaging is not available to admin accounts.');
  const targetStaffId = profile.role === 'founder' ? staffId : profile.id;
  if (!targetStaffId) throw new Error('Choose a conversation first.');
  const supabase = await createClient();
  let query = supabase.from('staff_private_messages')
    .update({ read_at: new Date().toISOString() })
    .eq('staff_id', targetStaffId)
    .is('read_at', null);
  if (profile.role === 'founder') query = query.or(`sender_id.neq.${profile.id},lead_id.not.is.null`);
  else query = query.neq('sender_id', profile.id);
  const { error } = await query;
  if (error) throw new Error(error.message);
  revalidatePath('/private-chat');
  return { success: true };
}

export async function sendPrivateMessage(formData: FormData) {
  if (error) throw new Error(error.message);
  revalidatePath('/private-chat');
  return { success: true };
}

export async function sendPrivateMessage(formData: FormData) {
  const profile = await requireProfile();
  const staffId = profile.role === 'founder' ? String(formData.get('staff_id') ?? '').trim() : profile.id;
  const body = String(formData.get('body') ?? '').trim();
  if (!staffId || !body || body.length > 5000) throw new Error('Enter a message.');
  if (profile.role === 'admin') throw new Error('Private founder messaging is not available to admin accounts.');
  const supabase = await createClient();
  const { error } = await supabase.from('staff_private_messages').insert({ staff_id: staffId, sender_id: profile.id, body });
  if (error) throw new Error(error.message);
  revalidatePath('/private-chat');
  await notifyPrivateChatEmails();
  return { success: true };
}
