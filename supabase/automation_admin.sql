-- Run after schema.sql and the existing resume/email integration migrations.
-- New sign-ups are normal users. Never let a client update their own role.
alter table public.profiles add column if not exists role text not null default 'user';
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('user', 'admin'));

-- IMPORTANT: Promote only a trusted administrator manually from the SQL Editor.
-- Replace the email below with the verified administrator's account email.
-- update public.profiles p set role = 'admin'
-- from auth.users u where p.id = u.id and lower(u.email) = lower('ADMIN_EMAIL@example.com');

-- Prevent normal authenticated users from changing role through profile updates.
create or replace function public.prevent_profile_role_change()
returns trigger language plpgsql as $$
begin
  if new.role is distinct from old.role and auth.role() <> 'service_role' then
    raise exception 'Only a database administrator may change account roles';
  end if;
  return new;
end;
$$;
drop trigger if exists prevent_profile_role_change_trigger on public.profiles;
create trigger prevent_profile_role_change_trigger before update on public.profiles
for each row execute procedure public.prevent_profile_role_change();
