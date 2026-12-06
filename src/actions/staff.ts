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
    const sectorValue = formData.get('sales_sector');
    const sectors = ['Manufacturing & FMCG', 'Logistics & Supply Chain', 'Healthcare', 'Hospitality', 'Corporate Organizations & Institutions'];
    if (sectorValue !== null) { const sector = String(sectorValue).trim(); if (sector && !sectors.includes(sector)) throw new Error('Invalid sales sector'); updates.sales_sector = sector || null; }
    if (role) {
      if (!['admin', 'staff'].includes(role)) throw new Error('Only staff and admin roles can be assigned here. Founder status is protected.');
      updates.role = role;
    }
    if (isActive !== null) {
      if (isActive !== 'true' && isActive !== 'false') throw new Error('Invalid account status.');
      updates.is_active = isActive === 'true';
      updates.invitation_pending = false;
    }
    if (fullName) updates.full_name = fullName;
    if (Object.keys(updates).length === 0) throw new Error('Nothing to update');

    const admin = await createAdminClient();
    const { data: target, error: targetError } = await admin
      .from('profiles')
      .select('id, role, email, sales_sector')
      .eq('id', id)
      .maybeSingle();
    if (targetError || !target) throw new Error('Could not verify staff member.');
    if (target.role === 'founder') throw new Error('Founder accounts are protected and cannot be modified through staff management.');

    const oldSector: string | null = target.sales_sector ?? null;
    const email: string | null = target.email ?? null;
    const { error } = await admin.from('profiles').update(updates).eq('id', id);
    if (error) throw new Error('Update failed: ' + error.message);
    let warning = '';
    const sector = updates.sales_sector as string | null | undefined;
    if (sector && sector !== oldSector && email) {
      const key = process.env.RESEND_API_KEY;
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://control.vectorcodes.com.ng';
      if (!key) warning = ' Sector saved, but email notification was not sent: RESEND_API_KEY is missing.';
      else {
        try {
          const from = process.env.CHAT_EMAIL_FROM || 'Vector Control <noreply@vectorcodes.com.ng>';
          const response = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify({ from, to: [email], subject: 'Your Vector Codes sales sector assignment', text: 'You have been assigned to: ' + sector + '. Research organizations in this sector, identify decision-makers, make personalized approaches, follow up, and record activity in Vector Control. Do not promise prices, features or delivery dates without founder approval. Open Vector Control: ' + appUrl, html: '<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:28px;color:#18181b"><p>VECTOR CODES · MISSION 30</p><h2>Sales sector assigned</h2><h3>' + sector + '</h3><p>Research organizations in this sector, identify decision-makers, make personalized approaches, follow up, and record activity in Vector Control. Do not promise prices, features or delivery dates without founder approval.</p><a href="' + appUrl + '">Open Vector Control</a></div>' }) });
          if (!response.ok) warning = ' Sector saved, but Resend could not send the email (HTTP ' + response.status + ').';
        } catch { warning = ' Sector saved, but the notification email failed due to a network error.'; }
      }
    }
    revalidatePath('/staff'); revalidatePath('/overview');
    return withAuditWarning('Staff member updated.' + warning, await audit('update', 'staff', id, { ...updates, by: founder.id }));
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
    if (staffId) {
      const admin = await createAdminClient();
      const { data: assignee, error: assigneeError } = await admin
        .from('profiles')
        .select('id, role, is_active')
        .eq('id', staffId)
        .maybeSingle();
      if (assigneeError || !assignee || assignee.role !== 'staff' || assignee.is_active !== true) {
        throw new Error('Choose an active staff member for this assignment.');
      }
    }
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

    // Preserve financial and Realty history. Check restrictive references before
    // clearing any assignments; otherwise a failed delete could leave partial changes.
    const protectedReferences = [
      ['commission_entries', 'staff_id', 'commission records'],
      ['commission_entries', 'approved_by', 'commission approvals'],
      ['commission_entries', 'paid_by', 'commission payments'],
      ['live_clients', 'created_by', 'live client records'],
      ['realty_contacts', 'created_by', 'Realty contacts'],
      ['realty_deals', 'created_by', 'Realty deals'],
      ['realty_partnerships', 'created_by', 'Realty partnerships'],
      ['realty_properties', 'created_by', 'Realty properties'],
      ['realty_tasks', 'created_by', 'Realty tasks']
    ] as const;

    const blockers: string[] = [];
    for (const [table, column, label] of protectedReferences) {
      const { count, error: referenceError } = await admin
        .from(table)
        .select('*', { count: 'exact', head: true })
        .eq(column, id);
      if (referenceError) throw new Error('Could not verify deletion safety. No records were changed. Please deactivate this account instead.');
      if ((count ?? 0) > 0) blockers.push(label);
    }
    if (blockers.length) {
      throw new Error('This account is linked to ' + blockers.join(', ') + '. Its history must be preserved, so deactivate the account instead of deleting it.');
    }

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
