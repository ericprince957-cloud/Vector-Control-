'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import type { TablesUpdate } from '@/lib/database.types';
import { projectSchema, parseOrError } from '@/lib/validators';
import { runAction, audit, blankToNull, withAuditWarning } from './helpers';

export async function saveProject(formData: FormData) {
  return runAction(async (profile) => {
    const { data, error } = parseOrError(projectSchema, formData);
    if (error || !data) throw new Error(error || 'Invalid form data');
    const supabase = await createClient();
    const id = blankToNull(formData.get('id'));
    const liveClientId = blankToNull(formData.get('live_client_id'));
    if (!liveClientId) throw new Error('Select a registered live client before saving this project.');
    const { data: liveClient, error: liveClientError } = await supabase.from('live_clients').select('id, client_name').eq('id', liveClientId).eq('is_active', true).maybeSingle();
    if (liveClientError) throw liveClientError;
    if (!liveClient) throw new Error('That live client is not active. Add or reactivate the client before creating a project.');

    if (profile.role === 'staff') {
      throw new Error('Staff can work on assigned tasks, but project records are managed by the founder and admins.');
    }
    if (!id && profile.role !== 'founder') {
      throw new Error('Only the founder can create client delivery projects.');
    }

    if (id) {
      const { data: existingProject, error: existingProjectError } = await supabase
        .from('projects').select('deal_id, status').eq('id', id).maybeSingle();
      if (existingProjectError) throw existingProjectError;
      if (data.status === 'completed' && existingProject?.status !== 'completed' && profile.role !== 'founder') {
        throw new Error('Only the founder can complete a project and add its value to the business balance.');
      }
      if (existingProject?.deal_id && existingProject.deal_id !== blankToNull(data.deal_id)) {
        throw new Error('A project created from a deal must remain linked to that deal.');
      }
    }

    let assignedTo = blankToNull(data.assigned_to);
    if (data.deal_id) {
      const { data: linkedDeal, error: linkedDealError } = await supabase
        .from('deals').select('assigned_to, deal_value, currency, live_client_id').eq('id', data.deal_id).maybeSingle();
      if (linkedDealError) throw linkedDealError;
      if (!linkedDeal) throw new Error('The linked deal could not be found.');
      if (linkedDeal.live_client_id !== liveClient.id) throw new Error('The project and deal must use the same live client.');
      if (Number(linkedDeal.deal_value) !== data.contract_value || linkedDeal.currency !== data.currency) {
        throw new Error('Project price and currency must match the linked deal exactly.');
      }
      if (!assignedTo) assignedTo = linkedDeal.assigned_to ?? null;
    }

    const values: TablesUpdate<'projects'> = {
      project_name: data.project_name,
      client_name: liveClient.client_name,
      live_client_id: liveClient.id,
      deal_id: blankToNull(data.deal_id),
      description: data.description ?? '',
      contract_value: data.contract_value,
      currency: data.currency,
      start_date: blankToNull(data.start_date as string),
      due_date: blankToNull(data.due_date as string),
      assigned_to: assignedTo,
      status: data.status,
      completed_at: data.status === 'completed' ? new Date().toISOString() : null
    };

    if (id && profile.role !== 'founder') {
      delete values.contract_value;
      delete values.currency;
      delete values.completed_at;
    }

    if (id) {
      const { error: upErr } = await supabase.from('projects').update(values).eq('id', id);
      if (upErr) throw upErr;
      revalidatePath('/projects');
      revalidatePath('/overview');
      revalidatePath('/finance');
      return withAuditWarning(data.status === 'completed' ? 'Project completed. Its value has been added to your balance.' : 'Project updated', await audit('update', 'project', id, { status: data.status }));
    }

    const { data: created, error: inErr } = await supabase
      .from('projects')
      .insert({ ...values, created_by: profile.id })
      .select('id')
      .single();
    if (inErr) throw inErr;
    revalidatePath('/projects');
    revalidatePath('/overview');
    revalidatePath('/finance');
    return withAuditWarning('Project created', await audit('create', 'project', created.id, { name: data.project_name }));
  });
}


export async function uploadProjectFile(formData: FormData) {
  return runAction(async (profile) => {
    const projectId = String(formData.get('project_id') ?? '').trim();
    const file = formData.get('file');
    if (!projectId || !(file instanceof File) || file.size === 0) throw new Error('Choose a file to upload.');
    if (file.size > 20 * 1024 * 1024) throw new Error('File is too large. Maximum size is 20 MB.');
    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf', 'text/plain', 'application/zip',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'];
    if (!allowed.includes(file.type)) throw new Error('File type not supported. Upload an image, PDF, ZIP, DOCX, XLSX or text file.');
    const supabase = await createClient();
    const { data: project, error: projectError } = await supabase.from('projects')
      .select('id, project_name, assigned_to').eq('id', projectId).maybeSingle();
    if (projectError) throw projectError;
    if (!project) throw new Error('Project not found.');
    if (profile.role === 'staff' && project.assigned_to !== profile.id) {
      throw new Error('You can only upload files to projects assigned to you.');
    }
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-').slice(-100) || 'project-file';
    const path = `${projectId}/${crypto.randomUUID()}-${safeName}`;
    const { error: uploadError } = await supabase.storage.from('project-files').upload(path, file, {
      contentType: file.type, upsert: false
    });
    if (uploadError) throw uploadError;
    revalidatePath(`/projects/${projectId}`);
    return withAuditWarning('Project file uploaded', await audit('file_upload', 'project', projectId, { file_name: file.name }));
  });
}

export async function deleteProject(formData: FormData) {
  return runAction(async (profile) => {
    if (profile.role !== 'founder') throw new Error('Only the founder can permanently delete projects.');
    const id = String(formData.get('id') ?? '');
    if (!id) throw new Error('Project ID is required');
    const supabase = await createClient();
    const { data: project, error: lookupError } = await supabase.from('projects').select('deal_id').eq('id', id).maybeSingle();
    if (lookupError) throw lookupError;
    if (project?.deal_id) throw new Error('This project is linked to a client deal and cannot be deleted separately. Delete the deal if you need to remove both records.');
    const { error } = await supabase.from('projects').delete().eq('id', id);
    if (error) throw error;
    revalidatePath('/projects');
    revalidatePath('/deals');
    revalidatePath('/finance');
    return withAuditWarning('Project deleted', await audit('delete', 'project', id));
  });
}

const PROJECT_STATUS_VALUES = ['not_started', 'in_progress', 'review', 'completed', 'on_hold', 'cancelled'];

/** Quick status change from the list. Closing or cancelling a project is founder-only (also enforced in the database). */
export async function updateProjectStatus(formData: FormData) {
  return runAction(async (profile) => {
    const id = String(formData.get('id') ?? '').trim();
    const status = String(formData.get('status') ?? '').trim();
    if (!id) throw new Error('Project is missing');
    if (!PROJECT_STATUS_VALUES.includes(status)) throw new Error('Invalid status');
    if (profile.role === 'staff') throw new Error('Project records are managed by the founder and admins.');
    if (profile.role !== 'founder' && (status === 'completed' || status === 'cancelled')) {
      throw new Error('Only the founder can complete or cancel a project.');
    }
    const supabase = await createClient();
    const patch: TablesUpdate<'projects'> = { status: status as TablesUpdate<'projects'>['status'] };
    if (profile.role === 'founder') patch.completed_at = status === 'completed' ? new Date().toISOString() : null;
    const { data, error } = await supabase.from('projects').update(patch).eq('id', id).select('id');
    if (error) throw error;
    if (!data?.length) throw new Error('Could not update this project');
    revalidatePath('/projects');
    revalidatePath(`/projects/${id}`);
    revalidatePath('/overview');
    return withAuditWarning(status === 'completed' ? 'Project completed — its contract value has been added to your balance.' : `Status set to ${status === 'review' ? 'under review' : status.replace(/_/g, ' ')}`, await audit('status_change', 'project', id, { status }));
  });
}

/** Start delivery only when the founder explicitly begins work on a won deal. */
export async function startProjectFromDeal(formData: FormData) {
  return runAction(async (profile) => {
    if (profile.role !== 'founder') throw new Error('Only the founder can start a client project.');
    const dealId = String(formData.get('deal_id') ?? '').trim();
    if (!dealId) throw new Error('Deal is missing.');
    const supabase = await createClient();
    const { data: deal, error: dealError } = await supabase
      .from('deals')
      .select('id, title, deal_value, currency, live_client_id, assigned_to, created_by, status, description, client:live_clients(id, client_name)')
      .eq('id', dealId)
      .maybeSingle();
    if (dealError) throw dealError;
    if (!deal) throw new Error('Deal not found.');
    if (deal.status !== 'won') throw new Error('Only a won deal can be started as a client project.');

    const { data: existing, error: existingError } = await supabase
      .from('projects').select('id').eq('deal_id', dealId).maybeSingle();
    if (existingError) throw existingError;
    if (existing) {
      revalidatePath('/projects');
      return 'A project already exists for this deal.';
    }

    const liveClient = Array.isArray(deal.client) ? deal.client[0] : deal.client;
    if (!liveClient) throw new Error('This deal is not linked to a live client. Edit the deal and choose one first.');
    const { data: created, error: createError } = await supabase.from('projects').insert({
      deal_id: deal.id,
      client_name: liveClient.client_name,
      live_client_id: liveClient.id,
      project_name: deal.title,
      description: deal.description || '',
      contract_value: deal.deal_value,
      currency: deal.currency,
      status: 'in_progress',
      start_date: new Date().toISOString().slice(0, 10),
      assigned_to: deal.assigned_to,
      created_by: profile.id
    }).select('id').single();
    if (createError) throw createError;

    const { error: paymentError } = await supabase.from('payments')
      .update({ project_id: created.id })
      .eq('deal_id', dealId)
      .is('project_id', null);
    if (paymentError) throw paymentError;

    revalidatePath('/projects');
    revalidatePath(`/projects/${created.id}`);
    revalidatePath('/deals');
    revalidatePath(`/deals/${dealId}`);
    revalidatePath('/finance');
    revalidatePath('/overview');
    return withAuditWarning('Project started. It is now visible in Projects.', await audit('create', 'project', created.id, { deal_id: dealId, source: 'start_project' }));
  });
}
