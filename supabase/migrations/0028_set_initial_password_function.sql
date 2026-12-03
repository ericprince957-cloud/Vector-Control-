-- Sets the temporary password on an invited, not-yet-confirmed account WITHOUT going through the
-- Auth admin API (which wipes the pending invitation token). Server (service role) only.
create or replace function public.set_initial_password(p_user uuid, p_password text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare v_rows int;
begin
  if length(coalesce(p_password, '')) < 6 then raise exception 'Password too short'; end if;
  update auth.users u
     set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf', 10)),
         updated_at = now()
   where u.id = p_user
     and u.email_confirmed_at is null
     and exists (select 1 from public.profiles p where p.id = u.id and p.invitation_pending = true and p.is_active = false);
  get diagnostics v_rows = row_count;
  return v_rows = 1;
end $$;

revoke all on function public.set_initial_password(uuid, text) from public, anon, authenticated;
grant execute on function public.set_initial_password(uuid, text) to service_role;
