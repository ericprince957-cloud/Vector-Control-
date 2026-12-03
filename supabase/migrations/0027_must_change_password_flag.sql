-- Server-enforced "first login" flag. Users have SELECT-only access to profiles, so only the
-- service role (the app's server) can set or clear it; it cannot be edited from the browser.
alter table public.profiles add column if not exists must_change_password boolean not null default false;
