'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { requireProfile } from '@/lib/auth';

async function founderClient() {
  const profile = await requireProfile();
  if (profile.role !== 'founder') throw new Error('Founder access required');
  return createClient();
}

export async function createRealtyTask(formData: FormData) {
  const title = String(formData.get('title') ?? '').trim();
  const notes = String(formData.get('notes') ?? '').trim();
  const dueDate = String(formData.get('due_date') ?? '').trim();
  if (!title) throw new Error('Enter a task first');
  const supabase = await founderClient();
  const { error } = await supabase.from('realty_tasks').insert({
    title, notes, due_date: dueDate || null
  });
  if (error) throw new Error('Could not create this task. Please try again.');
  revalidatePath('/realty/checklist');
}

export async function toggleRealtyTask(formData: FormData) {
  const id = String(formData.get('id') ?? '');
  const completed = String(formData.get('completed') ?? '') === 'true';
  if (!id) throw new Error('Task not found');
  const supabase = await founderClient();
  const { error } = await supabase.from('realty_tasks').update({
    is_completed: completed,
    completed_at: completed ? new Date().toISOString() : null
  }).eq('id', id);
  if (error) throw new Error('Could not update this task. Please try again.');
  revalidatePath('/realty/checklist');
}

export async function deleteRealtyTask(formData: FormData) {
  const id = String(formData.get('id') ?? '');
  if (!id) throw new Error('Task not found');
  const supabase = await founderClient();
  const { error } = await supabase.from('realty_tasks').delete().eq('id', id);
  if (error) throw new Error('Could not delete this task. Please try again.');
  revalidatePath('/realty/checklist');
}
