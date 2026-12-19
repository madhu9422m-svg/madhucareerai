-- MADHU CAREER AI: Admin control-center read access
-- Review this migration, back up your database, then run it in Supabase SQL Editor.
-- Admin authority is read only from trusted auth.app_metadata, never profiles.role.

-- Allow platform administrators to review the activity audit trail.
drop policy if exists "admins read all activity logs" on public.activity_logs;
create policy "admins read all activity logs"
  on public.activity_logs
  for select
  to authenticated
  using ((auth.jwt()->'app_metadata'->>'role') = 'admin');

-- Admins can inspect profiles for the user-management screen.
drop policy if exists "admins read all profiles" on public.profiles;
create policy "admins read all profiles"
  on public.profiles
  for select
  to authenticated
  using ((auth.jwt()->'app_metadata'->>'role') = 'admin');

grant select on public.activity_logs to authenticated;
grant select on public.profiles to authenticated;

notify pgrst, 'reload schema';
