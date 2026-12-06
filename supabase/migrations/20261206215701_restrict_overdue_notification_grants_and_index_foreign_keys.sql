REVOKE ALL PRIVILEGES ON TABLE public.task_overdue_notifications FROM PUBLIC;
REVOKE ALL PRIVILEGES ON TABLE public.task_overdue_notifications FROM anon;
REVOKE ALL PRIVILEGES ON TABLE public.task_overdue_notifications FROM authenticated;

CREATE INDEX IF NOT EXISTS chat_messages_sender_id_idx ON public.chat_messages (sender_id);
CREATE INDEX IF NOT EXISTS staff_applications_reviewed_by_idx ON public.staff_applications (reviewed_by);
CREATE INDEX IF NOT EXISTS live_clients_created_by_idx ON public.live_clients (created_by);
CREATE INDEX IF NOT EXISTS realty_tasks_created_by_idx ON public.realty_tasks (created_by);
CREATE INDEX IF NOT EXISTS chat_notifications_actor_id_idx ON public.chat_notifications (actor_id);
CREATE INDEX IF NOT EXISTS chat_notifications_message_id_idx ON public.chat_notifications (message_id);
CREATE INDEX IF NOT EXISTS chat_email_notifications_actor_id_idx ON public.chat_email_notifications (actor_id);
CREATE INDEX IF NOT EXISTS chat_email_notifications_recipient_id_idx ON public.chat_email_notifications (recipient_id);
CREATE INDEX IF NOT EXISTS staff_private_messages_lead_id_idx ON public.staff_private_messages (lead_id);
CREATE INDEX IF NOT EXISTS staff_private_messages_sender_id_idx ON public.staff_private_messages (sender_id);
CREATE INDEX IF NOT EXISTS staff_private_email_queue_message_id_idx ON public.staff_private_email_queue (message_id);
CREATE INDEX IF NOT EXISTS staff_private_email_queue_staff_id_idx ON public.staff_private_email_queue (staff_id);
