-- Founder-owned strategic plans for Vector Codes.
create table if not exists public.company_plans (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) > 0),
  description text not null default '',
  category text not null default 'Company',
  status text not null default 'planned' check (status in ('planned','in_progress','blocked','completed','paused')),
  funding_target numeric(14,2) check (funding_target is null or funding_target >= 0),
  target_date date,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.company_plans enable row level security;

grant select, insert, update, delete on public.company_plans to authenticated;

drop policy if exists "Founder can manage company plans" on public.company_plans;
create policy "Founder can manage company plans"
on public.company_plans
for all
to authenticated
using (
  exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'founder' and p.is_active = true)
)
with check (
  exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'founder' and p.is_active = true)
);

drop trigger if exists trg_company_plans_updated on public.company_plans;
create trigger trg_company_plans_updated
before update on public.company_plans
for each row execute function public.set_updated_at();

insert into public.company_plans (title, description, category, status, funding_target)
select 'Fund Vector Secure development', 'Begin funded development when TESTIFY ONE has generated at least ₦400,000 in revenue. Revenue is not automatically available capital; review costs and obligations before allocating funds.', 'Product development', 'planned', 400000
where not exists (select 1 from public.company_plans where title = 'Fund Vector Secure development');

insert into public.company_plans (title, description, category, status)
select 'Build Vector Cloud', 'Develop our own self-managed backend cloud platform, starting with a local prototype and expanding infrastructure when revenue can support it.', 'Infrastructure', 'planned'
where not exists (select 1 from public.company_plans where title = 'Build Vector Cloud');

insert into public.company_plans (title, description, category, status)
select 'Grow TESTIFY ONE revenue', 'Acquire customers, build trust, and generate sustainable product revenue to help fund future Vector Codes projects.', 'Revenue', 'in_progress'
where not exists (select 1 from public.company_plans where title = 'Grow TESTIFY ONE revenue');
