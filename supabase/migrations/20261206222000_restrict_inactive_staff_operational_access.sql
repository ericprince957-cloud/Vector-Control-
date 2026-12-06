-- Revoke operational access from deactivated staff while preserving
-- active staff self-service and active founder oversight.

DROP POLICY IF EXISTS "private messages visible to participants" ON public.staff_private_messages;
CREATE POLICY "private messages visible to participants"
ON public.staff_private_messages
FOR SELECT TO authenticated
USING (
  private.is_active_user()
  AND (
    (
      staff_id = (SELECT auth.uid())
      AND EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'staff'
          AND p.is_active = true
      )
    )
    OR private.is_founder_user()
  )
);

DROP POLICY IF EXISTS "participants can mark received messages as read" ON public.staff_private_messages;
CREATE POLICY "participants can mark received messages as read"
ON public.staff_private_messages
FOR UPDATE TO authenticated
USING (
  private.is_active_user()
  AND (
    (
      staff_id = (SELECT auth.uid())
      AND sender_id <> (SELECT auth.uid())
      AND EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'staff'
          AND p.is_active = true
      )
    )
    OR private.is_founder_user()
  )
)
WITH CHECK (
  private.is_active_user()
  AND (
    (
      staff_id = (SELECT auth.uid())
      AND sender_id <> (SELECT auth.uid())
      AND EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'staff'
          AND p.is_active = true
      )
    )
    OR private.is_founder_user()
  )
);

DROP POLICY IF EXISTS staff_bank_accounts_read_own_or_founder ON public.staff_bank_accounts;
CREATE POLICY staff_bank_accounts_read_own_or_founder
ON public.staff_bank_accounts
FOR SELECT TO authenticated
USING (
  private.is_founder_user()
  OR (
    user_id = (SELECT auth.uid())
    AND private.is_active_user()
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND p.role = 'staff'
        AND p.is_active = true
    )
  )
);

DROP POLICY IF EXISTS commission_entries_read_own_or_admin ON public.commission_entries;
CREATE POLICY commission_entries_read_own_or_admin
ON public.commission_entries
FOR SELECT TO authenticated
USING (
  private.is_active_user()
  AND (
    private.is_admin_user()
    OR staff_id = (SELECT auth.uid())
  )
);

DROP POLICY IF EXISTS tasks_read_scoped ON public.tasks;
CREATE POLICY tasks_read_scoped
ON public.tasks
FOR SELECT TO authenticated
USING (
  private.is_active_user()
  AND (
    private.is_admin_user()
    OR assigned_to = (SELECT auth.uid())
    OR created_by = (SELECT auth.uid())
  )
);

DROP POLICY IF EXISTS tasks_update_scoped ON public.tasks;
CREATE POLICY tasks_update_scoped
ON public.tasks
FOR UPDATE TO authenticated
USING (
  private.is_active_user()
  AND (
    private.is_admin_user()
    OR assigned_to = (SELECT auth.uid())
    OR created_by = (SELECT auth.uid())
  )
)
WITH CHECK (
  private.is_active_user()
  AND (
    private.is_admin_user()
    OR (
      created_by = (SELECT auth.uid())
      AND (assigned_to IS NULL OR assigned_to = (SELECT auth.uid()))
    )
    OR assigned_to = (SELECT auth.uid())
  )
);
