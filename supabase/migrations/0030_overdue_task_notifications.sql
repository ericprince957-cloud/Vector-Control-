-- One row per (task, due date) that has already been reported as overdue, so each overdue task
-- emails the founder exactly once (and again only if its due date is moved and it goes overdue again).
create table if not exists public.task_overdue_notifications (
  task_id uuid not null references public.tasks(id) on delete cascade,
  due_at timestamptz not null,
  notified_at timestamptz not null default now(),
  primary key (task_id, due_at)
);
alter table public.task_overdue_notifications enable row level security;
-- No policies: only the server (service role) reads or writes this table.
