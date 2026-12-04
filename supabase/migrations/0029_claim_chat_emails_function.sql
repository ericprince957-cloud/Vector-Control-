-- Atomically claims queued team-chat emails for sending (server / service role only).
-- Safe to call concurrently: rows are locked with SKIP LOCKED, and rows stuck in "processing"
-- for more than 10 minutes (crashed sender) are picked up again.
create or replace function public.claim_chat_emails(p_limit int default 20)
returns table (id uuid, recipient_email text, subject text, preview text, message_id uuid, attempt_count int)
language sql
security definer
set search_path = ''
as $$
  with c as (
    select n.id from public.chat_email_notifications n
     where (n.status = 'pending' and n.next_attempt_at <= now())
        or (n.status = 'processing' and n.locked_at < now() - interval '10 minutes')
     order by n.created_at
     limit greatest(1, least(coalesce(p_limit, 20), 100))
     for update skip locked
  )
  update public.chat_email_notifications n
     set status = 'processing', locked_at = now(), attempt_count = n.attempt_count + 1
    from c
   where n.id = c.id
  returning n.id, n.recipient_email, n.subject, n.preview, n.message_id, n.attempt_count;
$$;

revoke all on function public.claim_chat_emails(int) from public, anon, authenticated;
grant execute on function public.claim_chat_emails(int) to service_role;
