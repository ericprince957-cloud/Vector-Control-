'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import type { TablesUpdate } from '@/lib/database.types';
import { dealSchema, parseOrError } from '@/lib/validators';
import { runAction, audit, blankToNull, withAuditWarning } from './helpers';

export async function saveDeal(formData: FormData) {
  return runAction(async (profile) => {
    const { data, error } = parseOrError(dealSchema, formData);
    if (error || !data) throw new Error(error || 'Invalid deal data');
    const supabase = await createClient();
    const id = blankToNull(formData.get('id'));
    const amountPaid = Number(data.amount_paid ?? 0);

    if (!id && profile.role === 'admin') {
      throw new Error('Admins can manage deal assignments, but new sales deals must be created by the founder or assigned sales representative.');
    }
    if (!id && profile.role === 'staff' && data.status !== 'draft') {
      throw new Error('Sales staff can only create draft deals. The founder approves proposals and pricing.');
    }

    if (profile.role === 'founder' && amountPaid > Number(data.deal_value ?? 0)) {
      throw new Error('Amount paid cannot be greater than the agreed deal value.');
    }

    if (profile.role === 'founder') {
      const { data: completedForClient, error: completedLookupError } = await supabase
        .from('projects')
        .select('contract_value, currency')
        .eq('live_client_id', data.live_client_id)
        .eq('status', 'completed');
      if (completedLookupError) throw completedLookupError;
      const sameCurrencyProjects = (completedForClient ?? []).filter((project) => project.currency === data.currency);
      if (
        sameCurrencyProjects.length > 0 &&
        !sameCurrencyProjects.some((project) => Number(project.contract_value) === data.deal_value)
      ) {
        throw new Error('This live client already has a completed project. Use the same agreed price for this deal to prevent duplicate or mismatched balance entries.');
      }
    }

    const assignedTo = profile.role === 'staff' ? profile.id : blankToNull(data.assigned_to);

    const values: TablesUpdate<'deals'> = {
      title: data.title,
      live_client_id: data.live_client_id,
      description: data.description ?? '',
      deal_value: profile.role === 'staff' && !id ? 0 : data.deal_value,
      ...(profile.role === 'founder' ? { amount_paid: amountPaid } : {}),
      currency: data.currency,
      expected_close_date: blankToNull(data.expected_close_date as string),
      assigned_to: assignedTo,
      status: data.status,
      won_at: data.status === 'won' ? new Date().toISOString() : null
    };

    if (id && profile.role !== 'founder') {
      delete values.deal_value;
      delete values.currency;
      delete values.won_at;
    }

    if (id) {
      const { error: upErr } = await supabase.from('deals').update(values).eq('id', id);
      if (upErr) throw upErr;
      revalidatePath('/deals');
      revalidatePath(`/deals/${id}`);
      revalidatePath('/projects');
      revalidatePath('/finance');
      revalidatePath('/overview');
      return withAuditWarning('Deal updated', await audit('update', 'deal', id, { status: data.status }));
    }

    const { data: created, error: inErr } = await supabase
      .from('deals')
      .insert({ ...values, created_by: profile.id })
      .select('id')
      .single();
    if (inErr) throw inErr;
    revalidatePath('/deals');
    revalidatePath('/projects');
    revalidatePath('/finance');
    revalidatePath('/overview');
    return withAuditWarning('Deal created', await audit('create', 'deal', created.id, { title: data.title }));
  });
}

export async function updateDealStatus(formData: FormData) {
  return runAction(async () => {
    const supabase = await createClient();
    const id = String(formData.get('id'));
    const status = String(formData.get('status'));
    const { error } = await supabase
      .from('deals')
      .update({ status, won_at: status === 'won' ? new Date().toISOString() : null })
      .eq('id', id);
    if (error) throw error;
    revalidatePath('/deals');
    return withAuditWarning(`Deal marked ${status.replace('_', ' ')}`, await audit('status_change', 'deal', id, { status }));
  });
}

export async function deleteDeal(formData: FormData) {
  return runAction(async (profile) => {
    if (profile.role !== 'founder') throw new Error('Only the founder can permanently delete deals.');
    const id = String(formData.get('id') ?? '');
    if (!id) throw new Error('Deal ID is required');
    const supabase = await createClient();
    const { error } = await supabase.from('deals').delete().eq('id', id);
    if (error) throw error;
    revalidatePath('/deals');
    revalidatePath('/projects');
    revalidatePath('/finance');
    return withAuditWarning('Deal deleted', await audit('delete', 'deal', id));
  });
}
