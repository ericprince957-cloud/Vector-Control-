'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';

const missionApplicationSchema = z.object({
  full_name: z.string().trim().min(2).max(160),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().min(7).max(40),
  whatsapp: z.string().trim().max(40).optional(),
  location: z.string().trim().min(2).max(120),
  experience_level: z.enum(['no_experience', 'entry_level', 'intermediate', 'experienced']),
  years_experience: z.coerce.number().min(0).max(60).optional(),
  skills: z.string().max(600).optional(),
  linkedin_url: z.union([z.string().url(), z.literal('')]).optional(),
  cover_letter: z.string().trim().min(40).max(3000),
  availability: z.enum(['immediately', 'one_week', 'two_weeks', 'flexible']),
  website: z.string().max(0).optional()
});

export async function submitMission30Application(formData: FormData) {
  const parsed = missionApplicationSchema.safeParse({
    full_name: formData.get('full_name'),
    email: String(formData.get('email') ?? '').toLowerCase(),
    phone: formData.get('phone'),
    whatsapp: formData.get('whatsapp'),
    location: formData.get('location'),
    experience_level: formData.get('experience_level'),
    years_experience: formData.get('years_experience') || undefined,
    skills: formData.get('skills'),
    linkedin_url: formData.get('linkedin_url'),
    cover_letter: formData.get('cover_letter'),
    availability: formData.get('availability'),
    website: formData.get('website')
  });

  if (!parsed.success) {
    redirect('/mission-30/register?error=' + encodeURIComponent(parsed.error.issues[0]?.message || 'Please check your details'));
  }
  const data = parsed.data;
  if (data.website) redirect('/mission-30/register?submitted=1');

  const supabase = await createClient();
  const { error } = await supabase.from('staff_applications').insert({
    full_name: data.full_name,
    email: data.email,
    phone: data.phone,
    whatsapp: data.whatsapp || null,
    location: data.location,
    position: 'Mission 30 Sales Representative',
    recruitment_source: 'mission_30_public_registration',
    employment_type: 'commission',
    experience_level: data.experience_level,
    years_experience: data.years_experience ?? null,
    skills: (data.skills || '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 15),
    linkedin_url: data.linkedin_url || null,
    cover_letter: data.cover_letter,
    availability: data.availability,
    status: 'pending'
  });

  if (error) {
    const message = error.code === '23505'
      ? 'An application with this email already exists. Contact Vector Codes if you need to update it.'
      : 'We could not submit your application right now. Please try again.';
    redirect('/mission-30/register?error=' + encodeURIComponent(message));
  }

  revalidatePath('/mission-30-applications');
  revalidatePath('/recruitment');
  redirect('/mission-30/register?submitted=1');
}
