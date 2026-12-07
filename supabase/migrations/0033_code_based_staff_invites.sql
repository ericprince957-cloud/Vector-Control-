begin;
create table if not exists public.staff_invitation_codes (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 email text not null,
 code_hash text not null,
 expires_at timestamptz not null,
 used_at timestamptz,
 attempts integer not null default 0,
 created_at timestamptz not null default now()
);
create index if not exists staff_invitation_codes_email_idx on public.staff_invitation_codes(lower(email), created_at desc);
alter table public.staff_invitation_codes enable row level security;
revoke all on public.staff_invitation_codes from anon, authenticated;
commit;