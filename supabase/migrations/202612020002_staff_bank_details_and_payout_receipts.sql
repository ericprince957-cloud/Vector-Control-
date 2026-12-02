-- Staff bank details and private commission payout proof storage.
-- Applied to the live Vector Control Supabase project on 2026-12-02.

create table if not exists public.staff_bank_accounts (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  bank_name text not null check (char_length(bank_name) between 2 and 100),
  account_name text not null check (char_length(account_name) between 2 and 150),
  account_number text not null check (account_number ~ '^[0-9]{10}$'),
  updated_at timestamptz not null default now()
);
alter table public.staff_bank_accounts enable row level security;
revoke all on public.staff_bank_accounts from anon, public;
grant select, insert, update on public.staff_bank_accounts to authenticated;
drop policy if exists staff_bank_accounts_read_own_or_founder on public.staff_bank_accounts;
create policy staff_bank_accounts_read_own_or_founder
  on public.staff_bank_accounts for select to authenticated
  using (user_id = (select auth.uid()) or private.is_founder_user());
drop policy if exists staff_bank_accounts_insert_own on public.staff_bank_accounts;
create policy staff_bank_accounts_insert_own
  on public.staff_bank_accounts for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_active = true and p.role = 'staff')
  );
drop policy if exists staff_bank_accounts_update_own on public.staff_bank_accounts;
create policy staff_bank_accounts_update_own
  on public.staff_bank_accounts for update to authenticated
  using (
    user_id = (select auth.uid())
    and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_active = true and p.role = 'staff')
  )
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_active = true and p.role = 'staff')
  );
create or replace function private.set_staff_bank_account_updated_at()
returns trigger language plpgsql set search_path = ''
as $$ begin new.updated_at = now(); return new; end; $$;
drop trigger if exists staff_bank_accounts_set_updated_at on public.staff_bank_accounts;
create trigger staff_bank_accounts_set_updated_at before update on public.staff_bank_accounts
for each row execute function private.set_staff_bank_account_updated_at();

alter table public.commission_entries add column if not exists payout_receipt_path text;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('commission-payout-proofs', 'commission-payout-proofs', false, 5242880, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update set public = false, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','application/pdf'];

drop policy if exists payout_proofs_founder_insert on storage.objects;
create policy payout_proofs_founder_insert on storage.objects
for insert to authenticated
with check (bucket_id = 'commission-payout-proofs' and private.is_founder_user());
drop policy if exists payout_proofs_founder_read on storage.objects;
create policy payout_proofs_founder_read on storage.objects
for select to authenticated
using (bucket_id = 'commission-payout-proofs' and (
  private.is_founder_user() or (storage.foldername(name))[1] = (select auth.uid())::text
));
drop policy if exists payout_proofs_founder_delete on storage.objects;
create policy payout_proofs_founder_delete on storage.objects
for delete to authenticated
using (bucket_id = 'commission-payout-proofs' and private.is_founder_user());
