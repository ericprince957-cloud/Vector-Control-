CREATE OR REPLACE VIEW public.business_balance
WITH (security_invoker = true)
AS
SELECT
  'NGN'::text AS currency,
  COALESCE((
    SELECT sum(p.contract_value)
    FROM public.projects p
    WHERE p.status = 'completed'
  ), 0)::numeric(14,2) AS completed_project_value,
  (
    SELECT count(*)::integer
    FROM public.projects p
    WHERE p.status = 'completed'
  ) AS completed_projects,
  COALESCE((
    SELECT sum(e.amount)
    FROM public.expenses e
  ), 0)::numeric(14,2) AS total_expenses,
  (
    COALESCE((
      SELECT sum(p.contract_value)
      FROM public.projects p
      WHERE p.status = 'completed'
    ), 0)
    - COALESCE((
      SELECT sum(e.amount)
      FROM public.expenses e
    ), 0)
  )::numeric(14,2) AS balance,
  COALESCE((
    SELECT sum(p.contract_value)
    FROM public.projects p
    WHERE p.status = 'completed'
      AND p.completed_at >= date_trunc('month', now())
  ), 0)::numeric(14,2) AS month_earned,
  COALESCE((
    SELECT sum(e.amount)
    FROM public.expenses e
    WHERE e.expense_date >= date_trunc('month', now())::date
  ), 0)::numeric(14,2) AS month_expenses
WHERE private.is_founder_user() OR private.is_admin_user();

DROP POLICY IF EXISTS commission_entries_founder_update ON public.commission_entries;
CREATE POLICY commission_entries_admin_update
ON public.commission_entries
FOR UPDATE
TO authenticated
USING (private.is_admin_user())
WITH CHECK (private.is_admin_user());

REVOKE ALL ON public.business_balance FROM anon;
GRANT SELECT ON public.business_balance TO authenticated;
