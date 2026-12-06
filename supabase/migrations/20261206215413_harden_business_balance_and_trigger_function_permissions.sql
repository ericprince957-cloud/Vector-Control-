REVOKE ALL ON FUNCTION public.create_conversion_private_message() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_conversion_private_message() FROM anon;
REVOKE ALL ON FUNCTION public.create_conversion_private_message() FROM authenticated;

REVOKE ALL ON FUNCTION public.notify_staff_private_message_email() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.notify_staff_private_message_email() FROM anon;
REVOKE ALL ON FUNCTION public.notify_staff_private_message_email() FROM authenticated;

ALTER VIEW public.business_balance SET (security_invoker = true);
