import { z } from 'zod';

const optionalText = z.string().trim().max(2000).optional().or(z.literal(''));
const nullableDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable().or(z.literal(''));
const nullableDateTime = z.string().min(1).optional().nullable().or(z.literal(''));
const money = z.coerce.number().min(0).max(1_000_000_000_000);

export const outreachSchema = z.object({
  lead_name: z.string().trim().min(1, 'Business or person name is required').max(200),
  contact_name: optionalText,
  phone: optionalText,
  email: z.string().trim().email('Invalid email').optional().or(z.literal('')),
  whatsapp_link: optionalText,
  email_link: optionalText,
  telegram_link: optionalText,
  prefilled_message: optionalText,
  source: optionalText,
  channel: z.enum(['whatsapp','telegram','email','linkedin','phone','in_person','other']).default('whatsapp'),
  direction: z.enum(['outbound','inbound']).default('outbound'),
  subject: optionalText,
  message_summary: optionalText,
  outcome: z.enum(['no_response','interested','requested_info','meeting_scheduled','proposal_requested','not_interested','follow_up_required','referred']).default('no_response'),
  lead_status: z.enum(['new','contacted','responded','interested','not_interested','on_hold']).default('new'),
  contacted_at: nullableDateTime,
  next_follow_up_at: nullableDate
});

export const dealSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  live_client_id: z.string().uuid('Select a live client'),
  description: optionalText,
  deal_value: money.default(0),
  amount_paid: money.default(0),
  currency: z.string().length(3).default('NGN'),
  expected_close_date: nullableDate,
  assigned_to: z.string().uuid().optional().nullable().or(z.literal('')),
  status: z.enum(['draft','proposal_sent','negotiation','won','lost','cancelled']).default('draft')
});

export const projectSchema = z.object({
  project_name: z.string().trim().min(1, 'Project name is required').max(200),
  client_name: optionalText,
  deal_id: z.string().uuid().optional().nullable().or(z.literal('')),
  description: optionalText,
  contract_value: money.default(0),
  currency: z.string().length(3).default('NGN'),
  start_date: nullableDate,
  due_date: nullableDate,
  assigned_to: z.string().uuid().optional().nullable().or(z.literal('')),
  status: z.enum(['not_started','in_progress','review','under_review','completed','on_hold','cancelled']).default('not_started')
});

export const paymentSchema = z.object({
  deal_id: z.string().uuid().optional().nullable().or(z.literal('')),
  project_id: z.string().uuid().optional().nullable().or(z.literal('')),
  client_name: optionalText,
  amount: z.coerce.number().positive('Amount must be greater than zero'),
  currency: z.string().length(3).default('NGN'),
  status: z.enum(['pending','successful','failed','refunded']).default('pending'),
  payment_method: z.enum(['bank_transfer','cash','card','pos','other']),
  payment_reference: optionalText,
  paid_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  transaction_type: z.enum(['payment','refund']).default('payment'),
  notes: optionalText
});

export const expenseSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  category: z.string().trim().min(1).max(100).default('general'),
  amount: z.coerce.number().positive('Amount must be greater than zero'),
  currency: z.string().length(3).default('NGN'),
  expense_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  vendor: optionalText,
  reference: optionalText,
  notes: optionalText
});

export const rejectionSchema = z.object({
  deal_id: z.string().uuid().optional().nullable().or(z.literal('')),
  company_name: z.string().trim().min(1, 'Company name is required').max(200),
  contact_name: optionalText,
  category: z.enum(['too_expensive','budget_unavailable','chose_competitor','no_response','not_interested','existing_developer','postponed','trust_concerns','timing','other']),
  reason: optionalText,
  potential_value: money.default(0),
  currency: z.string().length(3).default('NGN'),
  rejected_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  follow_up_possible: z.enum(['true','false']).default('true'),
  follow_up_at: nullableDate,
  notes: optionalText
});

export const taskSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  description: optionalText,
  status: z.enum(['todo','in_progress','done','cancelled']).default('todo'),
  priority: z.enum(['low','medium','high','urgent']).default('medium'),
  due_at: nullableDateTime,
  assigned_to: z.string().uuid().optional().nullable().or(z.literal('')),
  live_client_id: z.string().uuid().optional().nullable().or(z.literal('')),
  deal_id: z.string().uuid().optional().nullable().or(z.literal('')),
  project_id: z.string().uuid().optional().nullable().or(z.literal(''))
});

export type ActionState = { ok: boolean; message: string };

export function parseOrError<T>(schema: z.ZodType<T>, formData: FormData): { data?: T; error?: string } {
  const raw = Object.fromEntries(formData.entries());
  const cleaned = Object.fromEntries(Object.entries(raw).filter(([, v]) => v !== ''));
  const result = schema.safeParse(cleaned);
  if (!result.success) {
    return { error: result.error.issues.map((i) => i.message).join('; ') };
  }
  return { data: result.data };
}
