'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireFounderForAction } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

export async function createCompanyPlan(formData: FormData) {
  const founder = await requireFounderForAction();
  const title = String(formData.get('title') ?? '').trim();
  const description = String(formData.get('description') ?? '').trim();
  const category = String(formData.get('category') ?? 'Company').trim() || 'Company';
  const status = String(formData.get('status') ?? 'planned');
  const fundingRaw = String(formData.get('funding_target') ?? '').trim();
  const targetDate = String(formData.get('target_date') ?? '').trim();

  if (!title) throw new Error('Plan title is required.');
  if (!['planned', 'in_progress', 'blocked', 'completed', 'paused'].includes(status)) {
    throw new Error('Invalid plan status.');
  }
  const fundingTarget = fundingRaw ? Number(fundingRaw) : null;
  if (fundingTarget !== null && (!Number.isFinite(fundingTarget) || fundingTarget < 0)) {
    throw new Error('Funding target must be a valid non-negative amount.');
  }

  const supabase = await createClient();
  const { error } = await supabase.from('company_plans').insert({
    title,
    description,
    category,
    status,
    funding_target: fundingTarget,
    target_date: targetDate || null,
    created_by: founder.id
  });
  if (error) throw new Error(error.message);

  revalidatePath('/plans');
  redirect('/plans');
}
