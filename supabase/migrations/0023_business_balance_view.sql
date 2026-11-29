-- Single source of truth for the business balance.
-- Rule: a project's contract value is added to the balance ONLY when the project is marked
-- completed. Prospects, deals and payments never change the balance. Balance = completed
-- project value - expenses. Visible to founder/admin only.
-- Rollback: drop view public.business_balance;
begin;
create or replace view public.business_balance
with (security_invoker = true) as
select
  'NGN'::text as currency,
  coalesce((select sum(contract_value) from public.projects where status = 'completed'), 0)::numeric(14,2) as completed_project_value,
  (select count(*) from public.projects where status = 'completed')::int as completed_projects,
  coalesce((select sum(amount) from public.expenses), 0)::numeric(14,2) as total_expenses,
  (coalesce((select sum(contract_value) from public.projects where status = 'completed'), 0)
    - coalesce((select sum(amount) from public.expenses), 0))::numeric(14,2) as balance,
  coalesce((select sum(contract_value) from public.projects
            where status = 'completed' and completed_at >= date_trunc('month', now())), 0)::numeric(14,2) as month_earned,
  coalesce((select sum(amount) from public.expenses
            where expense_date >= date_trunc('month', now())::date), 0)::numeric(14,2) as month_expenses
where private.is_founder_user() or private.is_admin_user();
grant select on public.business_balance to authenticated;
commit;
