-- Prospects are replaced by Outreach (people you message) + Live clients (people who accepted).
-- Additive only: the prospects table and prospect_id columns are kept (empty, unused) so nothing is destroyed.
-- Rollback: drop the added columns/indexes below.
begin;

alter table public.outreach_activities alter column prospect_id drop not null;
alter table public.outreach_activities
  add column if not exists lead_name text not null default '',
  add column if not exists contact_name text not null default '',
  add column if not exists phone text not null default '',
  add column if not exists email text not null default '',
  add column if not exists whatsapp_link text not null default '',
  add column if not exists email_link text not null default '',
  add column if not exists telegram_link text not null default '',
  add column if not exists prefilled_message text not null default '',
  add column if not exists source text not null default '',
  add column if not exists lead_status text not null default 'new',
  add column if not exists live_client_id uuid references public.live_clients(id) on delete set null;

alter table public.outreach_activities drop constraint if exists outreach_lead_status_check;
alter table public.outreach_activities add constraint outreach_lead_status_check
  check (lead_status in ('new','contacted','responded','interested','converted','not_interested','on_hold'));

alter table public.deals add column if not exists live_client_id uuid references public.live_clients(id) on delete restrict;
alter table public.tasks add column if not exists live_client_id uuid references public.live_clients(id) on delete set null;

create index if not exists outreach_lead_status_idx on public.outreach_activities (lead_status, contacted_at desc);
create index if not exists outreach_live_client_idx on public.outreach_activities (live_client_id);
create index if not exists deals_live_client_idx on public.deals (live_client_id);
create index if not exists tasks_live_client_idx on public.tasks (live_client_id);

commit;
