-- MADHU CAREER AI: make the agents work LIVE.
-- Run AFTER agent_execution_runtime.sql and schedule_automation.sql. Safe to re-run.
--
-- 1) Create two NEW Vault secrets first (Supabase -> Integrations -> Vault):
--      madhu_app_url            = https://YOUR_VERCEL_DOMAIN        (origin only)
--      madhu_automation_secret  = same value as SUPABASE_AUTOMATION_SECRET on Vercel
-- 2) Run this file.
-- Never paste real secrets into this file.

create extension if not exists pg_net;
create extension if not exists pg_cron;

-- Stop here with a clear message if the secrets are missing.
do $$
declare missing text[] := array[]::text[];
begin
  if not exists (select 1 from vault.decrypted_secrets where name = 'madhu_app_url') then missing := array_append(missing, 'madhu_app_url'); end if;
  if not exists (select 1 from vault.decrypted_secrets where name = 'madhu_automation_secret') then missing := array_append(missing, 'madhu_automation_secret'); end if;
  if cardinality(missing) > 0 then
    raise exception 'Supabase Vault is missing secret(s): %. Create them, then rerun.', array_to_string(missing, ', ');
  end if;
end $$;

-- A) Realtime: lets the dashboard feed update the moment a task changes.
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['agent_tasks', 'agent_activity_events'] loop
      begin
        execute format('alter publication supabase_realtime add table public.%I', t);
      exception when duplicate_object then null;
      end;
    end loop;
  end if;
end $$;

-- B) Instant start: when tasks are queued, wake the worker immediately.
--    Statement-level, so a batch insert of 10 tasks makes ONE worker call.
create or replace function public.madhu_wake_agent_worker()
returns trigger language plpgsql security definer
set search_path = public, extensions, vault, net
as $$
declare
  app_url text;
  secret text;
begin
  if not exists (select 1 from new_rows where status = 'queued') then return null; end if;
  select decrypted_secret into app_url from vault.decrypted_secrets where name = 'madhu_app_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'madhu_automation_secret';
  if app_url is null or secret is null then return null; end if;
  perform net.http_post(
    url := rtrim(app_url, '/') || '/api/agents/worker',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-supabase-automation-secret', secret),
    body := jsonb_build_object('source', 'db-trigger'),
    timeout_milliseconds := 55000
  );
  return null;
exception when others then
  return null; -- never block the task insert
end $$;
revoke all on function public.madhu_wake_agent_worker() from public, anon, authenticated;

drop trigger if exists madhu_wake_agent_worker on public.agent_tasks;
create trigger madhu_wake_agent_worker
  after insert on public.agent_tasks
  referencing new table as new_rows
  for each statement execute function public.madhu_wake_agent_worker();

-- C) Safety net: drain the queue every minute (retries, stuck tasks, missed wake-ups).
select cron.unschedule(jobid) from cron.job where jobname = 'madhu-agent-worker-every-minute';
select cron.schedule(
  'madhu-agent-worker-every-minute',
  '* * * * *',
  $$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'madhu_app_url') || '/api/agents/worker',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-supabase-automation-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'madhu_automation_secret')
      ),
      body := '{"source":"supabase-cron-worker"}'::jsonb,
      timeout_milliseconds := 55000
    );
  $$
);
