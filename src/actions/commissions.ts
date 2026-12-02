'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { runAction, audit, withAuditWarning } from './helpers';

export async function updateCommissionStatus(formData: FormData) {
  return runAction(async (profile) => {
    if (profile.role !== 'founder') throw new Error('Only the founder can approve or void commissions');

    const id = String(formData.get('id') ?? '').trim();
    const nextStatus = String(formData.get('status') ?? '').trim();
    if (!id) throw new Error('Commission record is missing');

    const transitions: Record<string, string> = {
      approved: 'pending',
      void: 'pending'
    };
    const previousStatus = transitions[nextStatus];
    if (!previousStatus) throw new Error('Invalid commission action');

    const supabase = await createClient();
    const { data, error } = await supabase
      .from('commission_entries')
      .update({ status: nextStatus })
      .eq('id', id)
      .eq('status', previousStatus)
      .select('id')
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new Error('This commission has already changed. Refresh and try again.');

    revalidatePath('/commissions');
    return withAuditWarning(
      nextStatus === 'approved' ? 'Commission approved' : 'Pending commission voided',
      await audit('status_change', 'commission_entry', id, { status: nextStatus })
    );
  });
}

export async function payApprovedCommissionBatch(formData: FormData) {
  return runAction(async (profile) => {
    if (profile.role !== 'founder') throw new Error('Only the founder can process commission payouts');
    const staffId = String(formData.get('staff_id') ?? '').trim();
    const payoutReference = String(formData.get('payout_reference') ?? '').trim();
    const proof = formData.get('payout_proof');
    if (!staffId) throw new Error('Select a sales representative');
    if (!payoutReference) throw new Error('Enter the bank transfer or payout reference');
    if (!(proof instanceof File) || proof.size === 0) throw new Error('Upload the transfer receipt or screenshot as proof');
    if (proof.size > 5 * 1024 * 1024) throw new Error('The proof file must be 5 MB or smaller');
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowed.includes(proof.type)) throw new Error('Upload a JPG, PNG, WEBP or PDF proof file');

    const supabase = await createClient();
    const { data: entries, error: readError } = await supabase
      .from('commission_entries')
      .select('id, commission_amount')
      .eq('staff_id', staffId)
      .eq('status', 'approved');
    if (readError) throw readError;
    const netAmount = (entries ?? []).reduce((sum, entry) => sum + Number(entry.commission_amount), 0);
    if (!entries?.length || netAmount <= 0) {
      throw new Error('There is no positive net approved commission to pay. Negative refund adjustments carry forward.');
    }

    const extension = proof.type === 'application/pdf' ? 'pdf' : proof.type.split('/')[1];
    const receiptPath = `${staffId}/${Date.now()}-${crypto.randomUUID()}.${extension}`;
    const { error: uploadError } = await supabase.storage
      .from('commission-payout-proofs')
      .upload(receiptPath, proof, { contentType: proof.type, upsert: false });
    if (uploadError) throw uploadError;

    const { data: updated, error } = await supabase
      .from('commission_entries')
      .update({ status: 'paid', payout_reference: payoutReference, payout_receipt_path: receiptPath })
      .eq('staff_id', staffId)
      .eq('status', 'approved')
      .select('id');
    if (error) throw error;
    if (!updated?.length) throw new Error('No approved commission entries were available for payout');

    revalidatePath('/commissions');
    revalidatePath('/staff');
    return withAuditWarning(
      `Net commission payout of ₦${netAmount.toLocaleString('en-NG')} recorded for ${updated.length} entries with proof attached`,
      await audit('commission_payout', 'commission_entry', null, { staff_id: staffId, amount: netAmount, entries: updated.length, payout_reference: payoutReference, receipt_attached: true })
    );
  });
}
