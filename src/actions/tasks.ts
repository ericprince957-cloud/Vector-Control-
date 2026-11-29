'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { taskSchema, parseOrError } from '@/lib/validators';
import { runAction, audit, blankToNull, withAuditWarning } from './helpers';

export async function saveTask(formData: FormData) {
  return runAction(async (profile) => {
    const { data, error } = parseOrError(taskSchema, formData);
    if (error || !data) throw new Error(error || 'Invalid form data');
    const supabase = await createClient();
    const values = {
      title: data.title,
      description: data.description ?? '',
      status: data.status,
      priority: data.priority,
      due_at: blankToNull(data.due_at as string),
      assigned_to: blankToNull(data.assigned_to) ?? profile.id,
      live_client_id: blankToNull(data.live_client_id),
      deal_id: blankToNull(data.deal_id),
      project_id: blankToNull(data.project_id),
      completed_at: data.status === 'done' ? new Date().toISOString() : null
    };
    const id = blankToNull(formData.get('id'));
    if (id) {
      const { error: upErr } = await supabase.from('tasks').update(values).eq('id', id);
      if (upErr) throw upErr;
      revalidatePath('/tasks');
      revalidatePath('/overview');
      return 'Task updated';
    }
    const { error: inErr } = await supabase.from('tasks').insert({ ...values, created_by: profile.id });
    if (inErr) throw inErr;
    revalidatePath('/tasks');
    revalidatePath('/overview');
    return withAuditWarning('Task created', await audit('create', 'task', null, { title: data.title }));
  });
}

export async function updateTaskStatus(formData: FormData) {
  return runAction(async () => {
    const supabase = await createClient();
    const id = String(formData.get('id') ?? '');
    const status = String(formData.get('status') ?? '');
    if (!id) throw new Error('Task is missing');
    if (!['todo', 'in_progress', 'done', 'cancelled'].includes(status)) throw new Error('Invalid task status');
    const { data, error } = await supabase
      .from('tasks')
      .update({ status, completed_at: status === 'done' ? new Date().toISOString() : null })
      .eq('id', id)
      .select('id, project_id');
    if (error) throw error;
    // RLS can silently match zero rows; never report success unless the task really changed.
    if (!data?.length) throw new Error('You do not have permission to change this task, or it no longer exists.');
    revalidatePath('/', 'layout');
    revalidatePath('/tasks');
    revalidatePath('/overview');
    revalidatePath('/projects');
    if (data[0].project_id) revalidatePath(`/projects/${data[0].project_id}`);
    return status === 'done' ? 'Done. Counted in your progress.' : `Task marked ${status.replace('_', ' ')}`;
  });
}
