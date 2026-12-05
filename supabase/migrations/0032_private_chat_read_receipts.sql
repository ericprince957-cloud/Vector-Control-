-- Track whether the recipient has opened each private message.
begin;

alter table public.staff_private_messages
  add column if not exists read_at timestamptz;

create index if not exists staff_private_messages_unread_idx
  on public.staff_private_messages(staff_id, read_at, created_at);

drop policy if exists "participants can mark received messages as read" on public.staff_private_messages;
create policy "participants can mark received messages as read"
on public.staff_private_messages for update to authenticated
using (
  (staff_id = auth.uid() and sender_id <> auth.uid())
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'founder' and p.is_active = true
  )
)
with check (
  (staff_id = auth.uid() and sender_id <> auth.uid())
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'founder' and p.is_active = true
  )
);

commit;
