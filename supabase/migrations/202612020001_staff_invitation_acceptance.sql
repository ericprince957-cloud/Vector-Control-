-- Secure staff invitation acceptance and automatic activation.
alter table public.profiles
  add column if not exists invitation_pending boolean not null default false;

create or replace function public.accept_staff_invitation()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_confirmed_at timestamptz;
  v_pending boolean;
  v_role text;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select u.email_confirmed_at into v_confirmed_at
  from auth.users u where u.id = v_uid;

  if v_confirmed_at is null then
    raise exception 'Email invitation must be verified first';
  end if;

  select p.invitation_pending, p.role into v_pending, v_role
  from public.profiles p where p.id = v_uid;

  if not coalesce(v_pending, false) or v_role not in ('staff', 'admin') then
    raise exception 'No pending staff invitation found';
  end if;

  update public.profiles
  set is_active = true, invitation_pending = false, updated_at = now()
  where id = v_uid and invitation_pending = true;

  return found;
end;
$$;

revoke all on function public.accept_staff_invitation() from public;
revoke all on function public.accept_staff_invitation() from anon;
grant execute on function public.accept_staff_invitation() to authenticated;
