-- Restrict live-client visibility to admins/founder and staff with related assigned work.
DROP POLICY IF EXISTS live_clients_select_active_users ON public.live_clients;

CREATE POLICY live_clients_select_scoped
ON public.live_clients
FOR SELECT
TO authenticated
USING (
  private.is_admin_user()
  OR (
    private.is_active_user()
    AND (
      EXISTS (
        SELECT 1
        FROM public.deals d
        WHERE d.live_client_id = live_clients.id
          AND (d.assigned_to = (SELECT auth.uid()) OR d.created_by = (SELECT auth.uid()))
      )
      OR EXISTS (
        SELECT 1
        FROM public.projects p
        WHERE p.live_client_id = live_clients.id
          AND (p.assigned_to = (SELECT auth.uid()) OR p.created_by = (SELECT auth.uid()))
      )
    )
  )
);
