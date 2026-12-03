'use client';

import { FormDialog } from './form-dialog';
import { Field, Input, Select, Textarea } from './ui';
import {
  LEAD_STATUSES, OUTREACH_CHANNELS, OUTREACH_OUTCOMES,
  DEAL_STATUSES, PROJECT_STATUSES, REJECTION_CATEGORIES, TASK_PRIORITIES, TASK_STATUSES, label
} from '@/lib/constants';
import type { ActionState } from '@/lib/validators';
import type { Opt } from '@/lib/ui-helpers';

type Action = (fd: FormData) => Promise<ActionState>;

const opts = (list: readonly string[]) => list.map((v) => <option key={v} value={v}>{label(v)}</option>);
const people = (list: Opt[]) => list.map((p) => <option key={p.id} value={p.id}>{p.name}</option>);
const day = (v: string | null | undefined) => (v ? v.slice(0, 10) : '');
const dateTimeLocal = (v: string | null | undefined) => (v ? new Date(v).toISOString().slice(0, 16) : '');
const today = () => new Date().toISOString().slice(0, 10);

const grid = 'grid gap-4 sm:grid-cols-2';

/*
 * LIVE-SCHEMA NOTE
 * The live database CHECK constraints differ from the app's zod enums for two
 * values: projects.status uses 'review' (app: 'under_review') and
 * rejections.category uses 'project_postponed' (app: 'postponed'). Choosing
 * either would always fail, so they are not offered here. See delivery notes.
 */
const SAFE_PROJECT_STATUSES = PROJECT_STATUSES.filter((s) => s !== 'under_review');
/** Status choices that match the live database ('review' is stored; shown as “Under review”). */
const PROJECT_STATUS_CHOICES = [...SAFE_PROJECT_STATUSES.slice(0, 2), 'review', ...SAFE_PROJECT_STATUSES.slice(2)];
const SAFE_REJECTION_CATEGORIES = REJECTION_CATEGORIES.filter((c) => c !== 'postponed');

/* ───────────────────────────── Outreach leads ───────────────────────────── */

export type LeadRow = {
  id: string; lead_name: string; contact_name: string; phone: string; email: string; whatsapp_link: string; email_link: string;
  telegram_link: string; prefilled_message: string; source: string; channel: string; subject: string | null; message_summary: string | null;
  outcome: string | null; lead_status: string; next_follow_up_at: string | null;
};

/** Add or edit a lead: a person/business you message. They become a Live client only when converted. */
export function LeadDialog({ action, lead }: { action: Action; lead?: LeadRow }) {
  const edit = Boolean(lead);
  return (
    <FormDialog
      title={edit ? 'Edit lead' : 'Add lead'}
      description={edit ? lead?.lead_name : 'Someone you will message. No price is recorded here.'}
      triggerLabel={edit ? 'Edit' : 'Add lead'}
      triggerVariant={edit ? 'ghost' : 'primary'}
      triggerSize={edit ? 'sm' : 'md'}
      icon={edit ? 'edit' : 'plus'}
      action={action}
      submitLabel={edit ? 'Save changes' : 'Add lead'}
    >
      {lead ? <input type="hidden" name="id" value={lead.id} /> : null}
      {lead ? <input type="hidden" name="email_link" value={lead.email_link} /> : null}
      {lead ? <input type="hidden" name="subject" value={lead.subject ?? ''} /> : null}
      <div className={grid}>
        <Field label="Business or person *"><Input name="lead_name" required defaultValue={lead?.lead_name} /></Field>
        <Field label="Contact person"><Input name="contact_name" defaultValue={lead?.contact_name ?? ''} /></Field>
        <Field label="Phone / WhatsApp number"><Input name="phone" type="tel" defaultValue={lead?.phone ?? ''} placeholder="0803…" /></Field>
        <Field label="Email"><Input name="email" type="email" defaultValue={lead?.email ?? ''} /></Field>
        <Field label="WhatsApp link (optional)"><Input name="whatsapp_link" defaultValue={lead?.whatsapp_link ?? ''} placeholder="https://wa.me/234..." /></Field>
        <Field label="Telegram (optional)"><Input name="telegram_link" defaultValue={lead?.telegram_link ?? ''} placeholder="https://t.me/username" /></Field>
        <Field label="Main channel"><Select name="channel" defaultValue={lead?.channel ?? 'whatsapp'}>{opts(OUTREACH_CHANNELS)}</Select></Field>
        <Field label="Source"><Input name="source" defaultValue={lead?.source ?? ''} placeholder="referral, x, cold outreach…" /></Field>
        <Field label="Status"><Select name="lead_status" defaultValue={lead?.lead_status ?? 'new'}>{opts(LEAD_STATUSES.filter((st) => st !== 'converted'))}</Select></Field>
        <Field label="Last response"><Select name="outcome" defaultValue={lead?.outcome ?? 'no_response'}>{opts(OUTREACH_OUTCOMES)}</Select></Field>
        <Field label="Next follow-up"><Input name="next_follow_up_at" type="date" defaultValue={day(lead?.next_follow_up_at)} /></Field>
        <Field label="Message to send" className="sm:col-span-2"><Textarea name="prefilled_message" defaultValue={lead?.prefilled_message ?? ''} placeholder="Hi {contact_name}, I came across {company_name}..." /></Field>
        <Field label="Notes" className="sm:col-span-2"><Textarea name="message_summary" defaultValue={lead?.message_summary ?? ''} placeholder="What was said, how they responded…" /></Field>
      </div>
    </FormDialog>
  );
}

/* ───────────────────────────── Deals ───────────────────────────── */

type DealRow = { id: string; title: string; live_client_id: string | null; description: string | null; deal_value: number | string; amount_paid?: number | string; expected_close_date: string | null; assigned_to: string | null; status: string };

export function DealDialog({ action, clients, staff, isFounder, deal }: { action: Action; clients: Opt[]; staff: Opt[]; isFounder: boolean; deal?: DealRow }) {
  const edit = Boolean(deal);
  return (
    <FormDialog
      title={edit ? 'Edit deal' : 'Create deal'}
      description={isFounder ? 'Deals track agreed contract value only. Your balance increases when the linked project is completed.' : 'Draft deals and proposed values need founder approval before they are final.'}
      triggerLabel={edit ? 'Edit' : 'Create deal'}
      triggerVariant={edit ? 'ghost' : 'primary'}
      icon={edit ? 'edit' : 'plus'}
      action={action}
      submitLabel={edit ? 'Save changes' : 'Create deal'}
    >
      {deal ? <input type="hidden" name="id" value={deal.id} /> : null}
      <input type="hidden" name="currency" value="NGN" />
      {/* Staff cannot choose a stage: the current stage (or draft) is sent unchanged. */}
      {!isFounder ? <input type="hidden" name="status" value={deal?.status ?? 'draft'} /> : null}
      <div className={grid}>
        <Field label="Deal title *"><Input name="title" required defaultValue={deal?.title} /></Field>
        <Field label="Live client *">
          <Select name="live_client_id" required defaultValue={deal?.live_client_id ?? ''}><option value="">Select a live client</option>{people(clients)}</Select>
        </Field>
        <Field label={isFounder ? 'Deal value (₦)' : 'Proposed value (₦)'} hint={isFounder ? undefined : 'Final pricing is approved by the founder.'}>
          <Input name="deal_value" type="number" min="0" step="0.01" defaultValue={deal ? String(deal.deal_value) : '0'} />
        </Field>
        {isFounder ? <Field label="Amount paid so far (₦)" hint="Counts toward your business balance until a matching project is completed. Cannot exceed the deal value."><Input name="amount_paid" type="number" min="0" max={deal ? String(deal.deal_value) : undefined} step="0.01" defaultValue={String(deal?.amount_paid ?? 0)} /></Field> : null}
        <Field label="Expected close date"><Input name="expected_close_date" type="date" defaultValue={day(deal?.expected_close_date)} /></Field>
        {isFounder ? (
          <>
            <Field label="Responsible staff"><Select name="assigned_to" defaultValue={deal?.assigned_to ?? ''}><option value="">Unassigned</option>{people(staff)}</Select></Field>
            <Field label="Stage"><Select name="status" defaultValue={deal?.status ?? 'draft'}>{opts(DEAL_STATUSES)}</Select></Field>
          </>
        ) : null}
        <Field label="Description / negotiation notes" className="sm:col-span-2"><Textarea name="description" defaultValue={deal?.description ?? ''} /></Field>
      </div>
    </FormDialog>
  );
}

/* ───────────────────────────── Projects ───────────────────────────── */

type ProjectRow = { id: string; project_name: string; client_name: string | null; live_client_id?: string | null; deal_id: string | null; description: string | null; contract_value: number | string; start_date: string | null; due_date: string | null; assigned_to: string | null; status: string };

export function ProjectDialog({ action, deals, staff, liveClients, project, isFounder = true }: { action: Action; deals: Opt[]; staff: Opt[]; liveClients: Opt[]; project?: ProjectRow; isFounder?: boolean }) {
  const edit = Boolean(project);
  const dealChoices = project?.deal_id && !deals.some((d) => d.id === project.deal_id) ? [...deals, { id: project.deal_id, name: 'Linked deal' }] : deals;
  return (
    <FormDialog
      title={edit ? 'Edit project' : 'Create project'}
      description={isFounder ? 'Update details, status, dates or the team any time.' : 'You can update details, dates, team and status. Contract value and closing or cancelling a project are founder-only.'}
      triggerLabel={edit ? 'Edit' : 'Create project'}
      triggerVariant={edit ? 'ghost' : 'primary'}
      icon={edit ? 'edit' : 'plus'}
      action={action}
      submitLabel={edit ? 'Save changes' : 'Create project'}
    >
      {project ? <input type="hidden" name="id" value={project.id} /> : null}
      <input type="hidden" name="currency" value="NGN" />
      <div className={grid}>
        <Field label="Project name *"><Input name="project_name" required defaultValue={project?.project_name} /></Field>
        <Field label="Live client *"><Select name="live_client_id" required defaultValue={project?.live_client_id ?? ''}><option value="">Select an existing live client</option>{people(liveClients)}</Select></Field>
        <Field label="Related won deal"><Select name="deal_id" defaultValue={project?.deal_id ?? ''}><option value="">None</option>{people(dealChoices)}</Select></Field>
        <Field label="Contract value (₦)" hint={project?.deal_id ? 'Edit the linked deal value to change this contract.' : isFounder ? undefined : 'Only the founder can change this.'}><Input name="contract_value" type="number" min="0" step="0.01" readOnly={!isFounder || Boolean(project?.deal_id) || project?.status === 'completed'} defaultValue={project ? String(project.contract_value) : '0'} /></Field>
        <Field label="Start date"><Input name="start_date" type="date" defaultValue={day(project?.start_date)} /></Field>
        <Field label="Due date"><Input name="due_date" type="date" defaultValue={day(project?.due_date)} /></Field>
        <Field label="Assigned to"><Select name="assigned_to" defaultValue={project?.assigned_to ?? ''}><option value="">Unassigned</option>{people(staff)}</Select></Field>
        {project?.status === 'completed' ? <><input type="hidden" name="status" value="completed" /><Field label="Status"><Input value="Completed · balance credit locked" readOnly /></Field></> : <Field label="Status"><Select name="status" defaultValue={project?.status ?? 'not_started'}>{PROJECT_STATUS_CHOICES.map((st) => <option key={st} value={st}>{st === 'review' ? 'Under review' : label(st)}</option>)}</Select></Field>}
        <Field label="Description" className="sm:col-span-2"><Textarea name="description" defaultValue={project?.description ?? ''} /></Field>
      </div>
    </FormDialog>
  );
}


/* ─────────────────────────── Live clients ─────────────────────────── */
export function LiveClientDialog({ action }: { action: Action }) {
  return (
    <FormDialog title="Add live client" description="Register a real client before creating their project." triggerLabel="Add live client" action={action} submitLabel="Save client">
      <div className={grid}>
        <Field label="Client / business name *"><Input name="client_name" required minLength={2} /></Field>
        <Field label="Contact person"><Input name="contact_name" /></Field>
        <Field label="Phone / WhatsApp"><Input name="phone" type="tel" /></Field>
        <Field label="Email"><Input name="email" type="email" /></Field>
        <Field label="Notes" className="sm:col-span-2"><Textarea name="notes" /></Field>
      </div>
    </FormDialog>
  );
}

/* ───────────────────────────── Finance ───────────────────────────── */

type ExpenseRow = { id: string; title: string; category: string | null; amount: number | string; expense_date: string; vendor: string | null; reference: string | null; notes: string | null };

export function ExpenseDialog({ action, categories, expense }: { action: Action; categories: string[]; expense?: ExpenseRow }) {
  const edit = Boolean(expense);
  const listId = 'expense-categories';
  return (
    <FormDialog
      title={edit ? 'Edit expense' : 'Record expense'}
      triggerLabel={edit ? 'Edit' : 'Record expense'}
      triggerVariant={edit ? 'ghost' : 'primary'}
      triggerSize={edit ? 'sm' : 'md'}
      icon={edit ? 'edit' : 'plus'}
      action={action}
      submitLabel={edit ? 'Save changes' : 'Record expense'}
    >
      {expense ? <input type="hidden" name="id" value={expense.id} /> : null}
      <input type="hidden" name="currency" value="NGN" />
      <div className={grid}>
        <Field label="Title *"><Input name="title" required defaultValue={expense?.title} /></Field>
        <Field label="Category">
          <Input name="category" list={listId} defaultValue={expense?.category ?? 'general'} placeholder="software, transport, salary…" />
        </Field>
        <datalist id={listId}>{categories.map((c) => <option key={c} value={c} />)}</datalist>
        <Field label="Amount (₦) *"><Input name="amount" type="number" min="0.01" step="0.01" required defaultValue={expense ? String(expense.amount) : undefined} /></Field>
        <Field label="Date paid *"><Input name="expense_date" type="date" required defaultValue={expense?.expense_date ?? today()} /></Field>
        <Field label="Vendor"><Input name="vendor" defaultValue={expense?.vendor ?? ''} /></Field>
        <Field label="Reference"><Input name="reference" defaultValue={expense?.reference ?? ''} /></Field>
        <Field label="Notes" className="sm:col-span-2"><Textarea name="notes" defaultValue={expense?.notes ?? ''} /></Field>
      </div>
    </FormDialog>
  );
}

/* ───────────────────────────── Rejections ───────────────────────────── */

export function RejectionDialog({ action, deals }: { action: Action; deals: Opt[] }) {
  return (
    <FormDialog
      title="Record rejection"
      description="Keep a record of who said no and why. History is never deleted."
      triggerLabel="Record rejection"
      action={action}
      submitLabel="Record rejection"
    >
      <input type="hidden" name="currency" value="NGN" />
      <div className={grid}>
        <Field label="Company name *"><Input name="company_name" required /></Field>
        <Field label="Contact name"><Input name="contact_name" /></Field>
        <Field label="Related deal"><Select name="deal_id" defaultValue=""><option value="">None</option>{people(deals)}</Select></Field>
        <Field label="Reason category"><Select name="category" defaultValue="not_interested">{opts(SAFE_REJECTION_CATEGORIES)}</Select></Field>
        <Field label="Potential value (₦)"><Input name="potential_value" type="number" min="0" step="0.01" defaultValue="0" /></Field>
        <Field label="Date *"><Input name="rejected_at" type="date" required defaultValue={today()} /></Field>
        <Field label="Follow-up possible"><Select name="follow_up_possible" defaultValue="true"><option value="true">Yes</option><option value="false">No</option></Select></Field>
        <Field label="Follow-up date"><Input name="follow_up_at" type="date" /></Field>
        <Field label="Reason / notes" className="sm:col-span-2"><Textarea name="reason" /></Field>
      </div>
    </FormDialog>
  );
}

/* ───────────────────────────── Tasks ───────────────────────────── */

type TaskRow = { id: string; title: string; description: string | null; status: string; priority: string; due_at: string | null; assigned_to: string | null; live_client_id: string | null; project_id: string | null; deal_id: string | null };

export function TaskDialog({ action, staff, clients, projects, task, defaultClientId, defaultProjectId }: {
  action: Action; staff: Opt[]; clients: Opt[]; projects: Opt[]; task?: TaskRow; defaultClientId?: string; defaultProjectId?: string;
}) {
  const edit = Boolean(task);
  return (
    <FormDialog
      title={edit ? 'Edit task' : 'Create task'}
      triggerLabel={edit ? 'Edit' : 'Create task'}
      triggerVariant={edit ? 'subtle' : 'primary'}
      triggerSize={edit ? 'sm' : 'md'}
      icon={edit ? 'edit' : 'plus'}
      action={action}
      submitLabel={edit ? 'Save changes' : 'Create task'}
    >
      {task ? <input type="hidden" name="id" value={task.id} /> : null}
      {task?.deal_id ? <input type="hidden" name="deal_id" value={task.deal_id} /> : null}
      <div className={grid}>
        <Field label="Title *" className="sm:col-span-2"><Input name="title" required defaultValue={task?.title} /></Field>
        <Field label="Assign to"><Select name="assigned_to" defaultValue={task?.assigned_to ?? ''}><option value="">Me</option>{people(staff)}</Select></Field>
        <Field label="Due (date & time)"><Input name="due_at" type="datetime-local" defaultValue={dateTimeLocal(task?.due_at)} /></Field>
        <Field label="Priority"><Select name="priority" defaultValue={task?.priority ?? 'medium'}>{opts(TASK_PRIORITIES)}</Select></Field>
        <Field label="Status"><Select name="status" defaultValue={task?.status ?? 'todo'}>{opts(TASK_STATUSES)}</Select></Field>
        <Field label="Related live client"><Select name="live_client_id" defaultValue={task?.live_client_id ?? defaultClientId ?? ''}><option value="">None</option>{people(clients)}</Select></Field>
        <Field label="Related project"><Select name="project_id" defaultValue={task?.project_id ?? defaultProjectId ?? ''}><option value="">None</option>{people(projects)}</Select></Field>
        <Field label="Description" className="sm:col-span-2"><Textarea name="description" defaultValue={task?.description ?? ''} /></Field>
      </div>
    </FormDialog>
  );
}

/* ───────────────────────────── Staff ───────────────────────────── */

export function InviteStaffDialog({ action }: { action: Action }) {
  return (
    <FormDialog
      title="Invite staff member"
      description="They get an invitation email. When they accept it, their account activates and they sign in with the temporary password 1234567, then must create their own password before using anything."
      triggerLabel="Invite staff"
      action={action}
      submitLabel="Send invitation"
      size="sm"
    >
      <div className="space-y-4">
        <Field label="Email *"><Input name="email" type="email" required autoComplete="off" /></Field>
        <Field label="Full name"><Input name="full_name" /></Field>
        <Field label="Role"><Select name="role" defaultValue="staff"><option value="staff">Staff</option><option value="admin">Admin</option></Select></Field>
      </div>
    </FormDialog>
  );
}
