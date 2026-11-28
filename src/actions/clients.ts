'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { runAction, audit, withAuditWarning } from './helpers';

export async function saveLiveClient(formData: FormData) {
  return runAction(async (profile) => {
    if (profile.role !== 'founder') throw new Error('Only the founder can add live clients.');
    const clientName = String(formData.get('client_name') ?? '').trim();
    if (clientName.length < 2) throw new Error('Enter a valid client name.');
    const supabase = await createClient();
    const values = {
      client_name: clientName,
      contact_name: String(formData.get('contact_name') ?? '').trim() || null,
      phone: String(formData.get('phone') ?? '').trim() || null,
      email: String(formData.get('email') ?? '').trim() || null,
      notes: String(formData.get('notes') ?? '').trim() || null,
      created_by: profile.id
    };
    const { data, error } = await supabase.from('live_clients').insert(values).select('id').single();
    if (error) {
      if (error.code === '23505') throw new Error('A live client with this name already exists.');
      throw error;
    }
    revalidatePath('/live-clients');
    revalidatePath('/projects');
    return withAuditWarning('Live client added', await audit('create', 'live_client', data.id, { client_name: clientName }));
  });
}

export async function archiveLiveClient(formData: FormData) {
  return runAction(async (profile) => {
    if (profile.role !== 'founder') throw new Error('Only the founder can archive live clients.');
    const id = String(formData.get('id') ?? '').trim();
    if (!id) throw new Error('Client is missing.');
    const supabase = await createClient();
    const { error } = await supabase.from('live_clients').update({ is_active: false }).eq('id', id);
    if (error) throw error;
    revalidatePath('/live-clients');
    revalidatePath('/projects');
    return withAuditWarning('Live client archived', await audit('archive', 'live_client', id));
  });
}
