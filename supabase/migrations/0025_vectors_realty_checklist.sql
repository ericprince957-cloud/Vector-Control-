create table if not exists public.realty_tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) > 0),
  notes text not null default '',
  due_date date,
  is_completed boolean not null default false,
  created_by uuid not null default auth.uid() references public.profiles(id) on delete restrict,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.realty_tasks enable row level security;
revoke all on public.realty_tasks from anon;
grant select, insert, update, delete on public.realty_tasks to authenticated;
drop policy if exists realty_tasks_founder_access on public.realty_tasks;
create policy realty_tasks_founder_access on public.realty_tasks
for all to authenticated
using ((select private.is_active_user()) and (select private.is_founder_user()))
with check ((select private.is_active_user()) and (select private.is_founder_user()));
create index if not exists realty_tasks_created_at_idx on public.realty_tasks(created_at desc);
create index if not exists realty_tasks_completion_due_idx on public.realty_tasks(is_completed, due_date);
