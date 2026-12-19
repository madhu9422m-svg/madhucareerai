-- MADHU CAREER AI: Supabase-native automation foundation (no n8n).
-- Run after schema.sql, role_resume_module.sql, email_approval_integration.sql,
-- autonomous_search_foundation.sql and madhu_12_agent_candidate_profile.sql.

-- Required table privileges: RLS remains the row-level security boundary.
alter table public.user_automation_settings add column if not exists last_run_at timestamptz;
grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.user_automation_settings to authenticated;
revoke all on table public.user_automation_settings from anon;
grant select on table public.agent_registry to authenticated;
revoke insert, update, delete on table public.agent_registry from authenticated;
grant all on table public.agent_registry to service_role;
grant select, insert on table public.agent_audit_events to authenticated;

-- Allow signed-in users to see the public agent roster, while only admins can change it.
drop policy if exists "authenticated users read agent roster" on public.agent_registry;
create policy "authenticated users read agent roster" on public.agent_registry
  for select to authenticated using (true);

-- Per-user agent task ledger. The service role is the only writer; users see their own tasks.
create table if not exists public.agent_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  agent_key text not null references public.agent_registry(agent_key) on delete restrict,
  task_type text not null,
  status text not null default 'queued' check (status in ('queued','running','completed','needs_review','failed','blocked','skipped')),
  input_json jsonb not null default '{}'::jsonb,
  output_json jsonb not null default '{}'::jsonb,
  error_message text,
  idempotency_key text,
  attempts integer not null default 0 check (attempts >= 0),
  created_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz,
  unique(user_id, agent_key, idempotency_key)
);
create index if not exists agent_tasks_user_created_idx on public.agent_tasks(user_id, created_at desc);
create index if not exists agent_tasks_status_created_idx on public.agent_tasks(status, created_at) where status in ('queued','running','failed');
alter table public.agent_tasks enable row level security;
drop policy if exists "users read own agent tasks" on public.agent_tasks;
create policy "users read own agent tasks" on public.agent_tasks for select to authenticated using (auth.uid() = user_id);
revoke all on public.agent_tasks from anon, authenticated;
grant select on public.agent_tasks to authenticated;
grant all on public.agent_tasks to service_role;

-- User-visible agent activity feed. Service role writes events; each user reads only their own.
create table if not exists public.agent_activity_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  agent_key text references public.agent_registry(agent_key) on delete set null,
  event_type text not null,
  message text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists agent_activity_user_created_idx on public.agent_activity_events(user_id, created_at desc);
alter table public.agent_activity_events enable row level security;
drop policy if exists "users read own agent activity" on public.agent_activity_events;
create policy "users read own agent activity" on public.agent_activity_events for select to authenticated using (auth.uid() = user_id);
revoke all on public.agent_activity_events from anon, authenticated;
grant select on public.agent_activity_events to authenticated;
grant all on public.agent_activity_events to service_role;

-- Cron + pg_net are used to invoke the Supabase Edge Function. Secrets must be added to Vault first.
create extension if not exists pg_cron;
create extension if not exists pg_net;
create extension if not exists supabase_vault with schema vault;

-- After storing project_url and service_role_key in Vault, run this scheduling statement:
-- select cron.schedule(
--   'madhu-career-ai-15-minute-discovery', '*/15 * * * *',
--   $$ select net.http_post(
--        url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/madhu-automation',
--        headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'service_role_key')),
--        body := '{}'::jsonb
--      ); $$
-- );
