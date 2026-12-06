alter table public.profiles add column if not exists sales_sector text;
alter table public.profiles drop constraint if exists profiles_sales_sector_check;
alter table public.profiles add constraint profiles_sales_sector_check
check (sales_sector is null or sales_sector in (
  'Manufacturing & FMCG',
  'Logistics & Supply Chain',
  'Healthcare',
  'Hospitality',
  'Corporate Organizations & Institutions'
));
