'use server';

import { revalidatePath } from 'next/cache';
import { requireFounderForAction } from '@/lib/auth';
import { createTrustAdminClient } from '@/lib/trust/admin';

export async function reviewTestifyPilotApplication(formData: FormData) {
  const profile = await requireFounderForAction();
  const id = String(formData.get('id') || '');
  const status = String(formData.get('status') || '');
  const note = String(formData.get('note') || '').trim();

  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error('Invalid pilot application.');
  if (!['approved', 'rejected'].includes(status)) throw new Error('Choose a valid decision.');
  if (status === 'rejected' && !note) throw new Error('Add a short reason before rejecting this application.');
  if (note.length > 1500) throw new Error('The review note is too long.');

  const supabase = createTrustAdminClient();
  const { data, error } = await supabase
    .from('pilot_applications')
    .update({
      status,
      review_note: note || null,
      reviewed_by_email: profile.email,
      reviewed_by_name: profile.full_name || profile.email,
      reviewed_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    })
    .eq('id', id)
    .eq('status', 'pending')
    .select('id')
    .maybeSingle();

  if (error) throw new Error('Unable to save the pilot decision: ' + error.message);
  if (!data) throw new Error('This application has already been reviewed or no longer exists. Refresh the page.');

  revalidatePath('/trust/pilot-applications');
  revalidatePath('/trust/overview');
}
