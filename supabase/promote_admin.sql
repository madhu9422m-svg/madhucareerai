-- MADHU CAREER AI: promote the already-registered owner account to platform admin.
-- Run ONLY in Supabase Dashboard > SQL Editor, after this email has signed up.
-- This modifies auth.users.raw_app_meta_data (Supabase app_metadata), not user_metadata.
-- Do not expose the Supabase service-role key in the browser or in chat.

do $$
declare
  target_user_id uuid;
begin
  select id into target_user_id
  from auth.users
  where lower(email) = lower('imax20252026@gmail.com')
  limit 1;

  if target_user_id is null then
    raise exception 'Admin account not found. First register and verify imax20252026@gmail.com, then run this script again.';
  end if;

  update auth.users
  set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
                          || jsonb_build_object('role', 'admin')
  where id = target_user_id;

  insert into public.profiles(id, username, full_name, role)
  values (target_user_id, 'imax20252026', 'MADHU CAREER AI Admin', 'user')
  on conflict (id) do update
    set full_name = coalesce(nullif(public.profiles.full_name, ''), excluded.full_name);

  raise notice 'Administrator role assigned to imax20252026@gmail.com. Sign out and sign back in to refresh the JWT.';
end;
$$;

notify pgrst, 'reload schema';
