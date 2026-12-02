-- Queue one email notification per active recipient for every new team chat message.
CREATE TABLE IF NOT EXISTS public.chat_email_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  recipient_email text NOT NULL,
  actor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  message_id uuid NOT NULL REFERENCES public.chat_messages(id) ON DELETE CASCADE,
  subject text NOT NULL,
  preview text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'sent', 'failed')),
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  locked_at timestamptz,
  sent_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (message_id, recipient_id)
);
CREATE INDEX IF NOT EXISTS chat_email_notifications_due_idx
  ON public.chat_email_notifications (next_attempt_at, created_at)
  WHERE status IN ('pending', 'failed');
ALTER TABLE public.chat_email_notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.chat_email_notifications FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.chat_email_notifications TO service_role;

CREATE OR REPLACE FUNCTION private.enqueue_team_chat_email_notifications()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.chat_email_notifications
    (recipient_id, recipient_email, actor_id, message_id, subject, preview)
  SELECT
    p.id,
    lower(trim(p.email)),
    NEW.sender_id,
    NEW.id,
    COALESCE(NULLIF(NEW.sender_name, ''), 'A team member') || ' sent a message in Vector Codes Team Chat',
    left(regexp_replace(NEW.body, E'[\\r\\n\\t]+', ' ', 'g'), 220)
  FROM public.profiles AS p
  WHERE p.is_active = true
    AND p.id <> NEW.sender_id
    AND p.email IS NOT NULL
    AND trim(p.email) <> ''
  ON CONFLICT (message_id, recipient_id) DO NOTHING;

  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.enqueue_team_chat_email_notifications() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS chat_message_enqueue_email_notifications ON public.chat_messages;
CREATE TRIGGER chat_message_enqueue_email_notifications
AFTER INSERT ON public.chat_messages
FOR EACH ROW
EXECUTE FUNCTION private.enqueue_team_chat_email_notifications();