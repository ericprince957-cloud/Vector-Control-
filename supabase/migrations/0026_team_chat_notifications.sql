-- Persisted in-app notifications for new team chat messages.
CREATE TABLE IF NOT EXISTS public.chat_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  actor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  message_id uuid NOT NULL REFERENCES public.chat_messages(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz
);
CREATE INDEX IF NOT EXISTS chat_notifications_recipient_unread_idx
  ON public.chat_notifications (recipient_id, created_at DESC) WHERE read_at IS NULL;
ALTER TABLE public.chat_notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.chat_notifications FROM anon, PUBLIC;
GRANT SELECT ON public.chat_notifications TO authenticated;
GRANT UPDATE (read_at) ON public.chat_notifications TO authenticated;
DROP POLICY IF EXISTS chat_notifications_select_own ON public.chat_notifications;
CREATE POLICY chat_notifications_select_own ON public.chat_notifications
  FOR SELECT TO authenticated USING (private.is_active_user() AND recipient_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS chat_notifications_mark_read_own ON public.chat_notifications;
CREATE POLICY chat_notifications_mark_read_own ON public.chat_notifications
  FOR UPDATE TO authenticated USING (private.is_active_user() AND recipient_id = (SELECT auth.uid()))
  WITH CHECK (private.is_active_user() AND recipient_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION private.notify_team_chat_message()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.chat_notifications (recipient_id, actor_id, message_id, title, body)
  SELECT p.id, NEW.sender_id, NEW.id,
    COALESCE(NULLIF(NEW.sender_name, ''), 'A team member') || ' sent a message',
    left(NEW.body, 180)
  FROM public.profiles p
  WHERE p.is_active = true AND p.id <> NEW.sender_id;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.notify_team_chat_message() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS chat_message_notify_team ON public.chat_messages;
CREATE TRIGGER chat_message_notify_team
AFTER INSERT ON public.chat_messages
FOR EACH ROW EXECUTE FUNCTION private.notify_team_chat_message();

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'chat_notifications') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_notifications;
  END IF;
END $$;
