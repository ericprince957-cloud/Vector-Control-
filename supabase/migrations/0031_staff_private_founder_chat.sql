-- Private one-to-one conversations between each staff member and the founder.
begin;

create table if not exists public.staff_private_messages (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.profiles(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 5000),
  lead_id uuid references public.outreach_activities(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists staff_private_messages_thread_idx on public.staff_private_messages(staff_id, created_at);
alter table public.staff_private_messages enable row level security;

drop policy if exists "private messages visible to participants" on public.staff_private_messages;
create policy "private messages visible to participants" on public.staff_private_messages for select to authenticated
using (
  staff_id = auth.uid()
  or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'founder' and p.is_active = true)
);

drop policy if exists "staff and founder can send private messages" on public.staff_private_messages;
create policy "staff and founder can send private messages" on public.staff_private_messages for insert to authenticated
with check (
  sender_id = auth.uid()
  and (
    (staff_id = auth.uid() and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'staff' and p.is_active = true))
    or
    (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'founder' and p.is_active = true)
      and exists (select 1 from public.profiles s where s.id = staff_id and s.role = 'staff' and s.is_active = true))
  )
);

create table if not exists public.staff_private_email_queue (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.profiles(id) on delete cascade,
  message_id uuid not null references public.staff_private_messages(id) on delete cascade,
  recipient_email text not null,
  subject text not null,
  preview text not null,
  status text not null default 'pending' check (status in ('pending','sent','failed')),
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
alter table public.staff_private_email_queue enable row level security;
revoke all on public.staff_private_email_queue from anon, authenticated;

create or replace function public.notify_staff_private_message_email()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  recipient public.profiles%rowtype;
  actor public.profiles%rowtype;
begin
  select * into actor from public.profiles where id = new.sender_id;
  if new.lead_id is not null then
    select * into recipient from public.profiles where role = 'founder' and is_active = true order by created_at asc limit 1;
  elsif actor.role = 'founder' then
    select * into recipient from public.profiles where id = new.staff_id and is_active = true;
  else
    select * into recipient from public.profiles where role = 'founder' and is_active = true order by created_at asc limit 1;
  end if;
  if recipient.id is not null and recipient.email is not null then
    insert into public.staff_private_email_queue(staff_id,message_id,recipient_email,subject,preview)
    values(new.staff_id,new.id,recipient.email,
      case when new.lead_id is not null then 'A staff lead was converted to a live client'
           when actor.role = 'founder' then 'New private message from Vector Codes'
           else 'New message from ' || coalesce(actor.full_name, 'a staff member') end,
      left(new.body, 240));
  end if;
  return new;
end $$;
drop trigger if exists staff_private_message_email_trigger on public.staff_private_messages;
create trigger staff_private_message_email_trigger after insert on public.staff_private_messages
for each row execute function public.notify_staff_private_message_email();

create or replace function public.create_conversion_private_message()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  founder_id uuid;
  staff_name text;
  v_client_name text;
  price_text text;
begin
  if new.lead_status = 'converted' and old.lead_status is distinct from 'converted' then
    select id into founder_id from public.profiles where role = 'founder' and is_active = true order by created_at asc limit 1;
    select coalesce(full_name,email) into staff_name from public.profiles where id = new.created_by;
    select lc.client_name into v_client_name from public.live_clients lc where lc.id = new.live_client_id;
    select to_char(d.deal_value, 'FM999,999,999,990.00') into price_text from public.deals d where d.live_client_id = new.live_client_id and d.status = 'won' order by d.created_at desc limit 1;
    if founder_id is not null and new.created_by is not null then
      insert into public.staff_private_messages(staff_id,sender_id,body,lead_id)
      values(new.created_by,founder_id,
        'Lead converted to a live client.' || E'\n\n' ||
        'Lead: ' || coalesce(new.lead_name,'') || E'\n' ||
        'Client: ' || coalesce(v_client_name,new.lead_name,'') || E'\n' ||
        'Staff member: ' || coalesce(staff_name,'Unknown') || E'\n' ||
        'Contact: ' || coalesce(new.contact_name,'Not provided') || E'\n' ||
        'Phone: ' || coalesce(new.phone,'Not provided') || E'\n' ||
        'Email: ' || coalesce(new.email,'Not provided') || E'\n' ||
        'Agreed price: ₦' || coalesce(price_text,'Not available') || E'\n\n' ||
        'Please review this conversion. You can reply here to discuss it.',
        new.id);
    end if;
  end if;
  return new;
end $$;
drop trigger if exists outreach_conversion_private_message on public.outreach_activities;
create trigger outreach_conversion_private_message after update of lead_status on public.outreach_activities
for each row execute function public.create_conversion_private_message();

alter publication supabase_realtime add table public.staff_private_messages;
commit;
