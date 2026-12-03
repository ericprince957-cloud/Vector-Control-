-- The founder account can never be deleted, demoted, deactivated or have its email changed.
create or replace function private.protect_founder_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if old.id = 'f891b41f-e95c-49ef-9ae4-579ce270259c'::uuid or lower(old.email) = 'vectorcodes15@gmail.com' then
      raise exception 'The founder account is locked and cannot be deleted.' using errcode = 'P0001';
    end if;
    return old;
  end if;
  if old.id = 'f891b41f-e95c-49ef-9ae4-579ce270259c'::uuid and lower(coalesce(new.email,'')) <> 'vectorcodes15@gmail.com' then
    raise exception 'The founder account email is locked.' using errcode = 'P0001';
  end if;
  return new;
end $$;

create or replace function private.protect_founder_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if old.id = 'f891b41f-e95c-49ef-9ae4-579ce270259c'::uuid then
      raise exception 'The founder account is locked and cannot be deleted.' using errcode = 'P0001';
    end if;
    return old;
  end if;
  if old.id = 'f891b41f-e95c-49ef-9ae4-579ce270259c'::uuid and (new.role <> 'founder' or new.is_active is distinct from true) then
    raise exception 'The founder account is locked: it cannot be demoted or deactivated.' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists protect_founder_auth_user on auth.users;
create trigger protect_founder_auth_user before delete or update of email on auth.users
  for each row execute function private.protect_founder_user();

drop trigger if exists protect_founder_profile on public.profiles;
create trigger protect_founder_profile before delete or update on public.profiles
  for each row execute function private.protect_founder_profile();
