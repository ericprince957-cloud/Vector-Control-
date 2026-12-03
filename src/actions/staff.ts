'use server';

import { revalidatePath } from 'next/cache';
import { createClient, createAdminClient } from '@/lib/supabase/server';
import { requireFounderForAction } from '@/lib/auth';
import { runAction, audit, blankToNull, withAuditWarning } from './helpers';
import { inviteWithDefaultPassword, DEFAULT_PASSWORD } from '@/lib/invite';

/**
 * Staff invitation — founder only, verified server-side. Privileged profile
 * writes go through the service-role admin client because normal users cannot
 * upsert other users' profiles under the live RLS policies.
 */
export async function inviteStaff(formData: FormData) {
  return runAction(async () => {
    const founder = await requireFounderForAction();
    const email = String(formData.get('email') ?? '').trim().toLowerCase();
    const fullName = String(formData.get('full_name') ?? '').trim();
    const role = String(formData.get('role') ?? 'staff');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Enter a valid email');
    if (!['admin', 'staff'].includes(role)) throw new Error('Invalid role');

    const admin = await createAdminClient();
    const user = await inviteWithDefaultPassword(admin, {
      email,
      fullName: fullName || email.split('@')[0],
      role: role as 'staff' | 'admin',
      source: 'vector_control'
    });
    revalidatePath('/staff');
    return withAuditWarning(`Invitation sent to ${email} (${role}). When they accept it from their email, the account activates and they sign in with the temporary password ${DEFAULT_PASSWORD}, then must create their own password.`, await audit('invite', 'staff', user.id, { email, role, by: founder.id }));
  });
}

/**
 * Activate / deactivate / change role — founder only, verified server-side,
 * executed through the admin client (privileged operation).
 * A founder can never demote their own founder account.
 */
export async function updateStaffMember(formData: FormData) {
  return runAction(async () => {
    const founder = await requireFounderForAction();
    const id = String(formData.get('id'));
    if (id === founder.id) throw new Error('You cannot modify your own founder account');

    const updates: Record<string, unknown> = {};
    const role = blankToNull(formData.get('role'));
    const isActive = formData.get('is_active');
    const fullName = blankToNull(formData.get('full_name'));
    if (role) {
      if (!['admin', 'staff', 'founder'].includes(role)) throw new Error('Invalid role');
      updates.role = role;
    }
    if (isActive !== null) { updates.is_active = isActive === 'true'; updates.invitation_pending = false; }
    if (fullName) updates.full_name = fullName;
    if (Object.keys(updates).length === 0) throw new Error('Nothing to update');

    const admin = await createAdminClient();
    const { error } = await admin.from('profiles').update(updates).eq('id', id);
    if (error) throw new Error('Update failed: ' + error.message);
    revalidatePath('/staff');
    return withAuditWarning('Staff member updated', await audit('update', 'staff', id, { ...updates, by: founder.id }));
  });
}

export async function assignRecord(formData: FormData) {
  return runAction(async (profile) => {
    if (profile.role === 'staff') throw new Error('Not permitted');
    const supabase = await createClient();
    const recordType = String(formData.get('record_type'));
    const recordId = String(formData.get('record_id'));
    const staffId = blankToNull(formData.get('staff_id'));
    if (recordType !== 'deal' && recordType !== 'project') throw new Error('This record type cannot be assigned.');
    const table = recordType === 'deal' ? 'deals' : 'projects';
    const { error } = await supabase.from(table).update({ assigned_to: staffId }).eq('id', recordId);
    if (error) throw error;
    revalidatePath('/staff');
    return withAuditWarning('Assignment updated', await audit('assign', table, recordId, { staff_id: staffId }));
  });
}

/**
 * Permanently remove a staff account — founder only.
 * Founder accounts are protected even if a forged request is submitted.
 */
export async function deleteStaffMember(formData: FormData) {
  return runAction(async () => {
    const founder = await requireFounderForAction();
    const id = String(formData.get('id') ?? '').trim();
    if (!id) throw new Error('Staff account not specified');
    if (id === founder.id) throw new Error('Your founder account is protected and cannot be deleted');

    const admin = await createAdminClient();
    const { data: member, error: lookupError } = await admin
      .from('profiles')
      .select('id, email, role')
      .eq('id', id)
      .maybeSingle();
    if (lookupError) throw new Error('Could not verify staff account: ' + lookupError.message);
    if (!member) throw new Error('Staff account not found');
    if (member.role === 'founder') throw new Error('Founder accounts are protected and cannot be deleted');

    // Clear ownership assignments first so existing business records remain intact.
    for (const table of ['tasks', 'deals', 'projects'] as const) {
      const { error } = await admin.from(table).update({ assigned_to: null }).eq('assigned_to', id);
      if (error) throw new Error('Could not safely remove staff assignments: ' + error.message);
    }

    const { error: deleteError } = await admin.auth.admin.deleteUser(id);
    if (deleteError) throw new Error('Could not delete staff login: ' + deleteError.message);

    revalidatePath('/staff');
    return withAuditWarning(
      `Staff account ${member.email || id} deleted; business records were retained and assignments cleared`,
      await audit('delete', 'staff', id, { email: member.email, role: member.role, by: founder.id })
    );
  });
}
