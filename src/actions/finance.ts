'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { paymentSchema, expenseSchema, parseOrError } from '@/lib/validators';
import { runAction, audit, blankToNull, withAuditWarning } from './helpers';

export async function savePayment(_formData: FormData) {
  return runAction(async () => {
    throw new Error('Manual payment entries are disabled. Completing a project automatically adds its contract value to your balance.');
  });
}

export async function saveExpense(formData: FormData) {
  return runAction(async (profile) => {
    if (profile.role === 'staff') throw new Error('Only the founder or an admin can manage financial records');

    const { data, error } = parseOrError(expenseSchema, formData);
    if (error || !data) throw new Error(error || 'Invalid form data');
    const supabase = await createClient();
    const values = {
      title: data.title,
      category: data.category,
      amount: data.amount,
      currency: data.currency,
      expense_date: data.expense_date,
      vendor: data.vendor ?? '',
      reference: data.reference ?? '',
      notes: data.notes ?? '',
      recorded_by: profile.id
    };
    const id = blankToNull(formData.get('id'));
    if (id) {
      const { error: upErr } = await supabase.from('expenses').update(values).eq('id', id);
      if (upErr) throw upErr;
      revalidatePath('/finance');
      revalidatePath('/overview');
      return withAuditWarning('Expense updated', await audit('update', 'expense', id, { amount: data.amount }));
    }
    const { data: created, error: inErr } = await supabase.from('expenses').insert(values).select('id').single();
    if (inErr) throw inErr;
    revalidatePath('/finance');
    revalidatePath('/overview');
    return withAuditWarning('Expense recorded', await audit('create', 'expense', created.id, { amount: data.amount }));
  });
}
