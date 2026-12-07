-- Allow Mission 30 applicants to use the existing staff application review and invitation workflow.
-- Existing Sales Representative applications remain valid and unchanged.
alter table public.staff_applications
  drop constraint if exists staff_applications_position_sales_only;

alter table public.staff_applications
  add constraint staff_applications_position_allowed
  check ("position" in ('Sales Representative', 'Mission 30 Sales Representative'));
