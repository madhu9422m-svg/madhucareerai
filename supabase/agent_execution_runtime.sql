-- MADHU CAREER AI executable-agent runtime foundation.
-- Run AFTER madhu_12_agent_candidate_profile.sql and the core schema migrations.
-- Safe to re-run. This does not enable autonomous applications or send email.

create table if not exists public.agent_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  agent_key text not null references public.agent_registry(agent_key) on delete restrict,
  task_type text not null,
  status text not null default 'queued'
    check (status in ('queued','running','completed','needs_review','failed','blocked','skipped')),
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

create index if not exists agent_tasks_user_created_idx
  on public.agent_tasks(user_id, created_at desc);
create index if not exists agent_tasks_queue_idx
  on public.agent_tasks(status, created_at) where status in ('queued','failed');

create table if not exists public.agent_activity_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  agent_key text references public.agent_registry(agent_key) on delete set null,
  event_type text not null,
  message text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists agent_activity_user_created_idx
  on public.agent_activity_events(user_id, created_at desc);

alter table public.agent_tasks enable row level security;
alter table public.agent_activity_events enable row level security;
alter table public.agent_registry enable row level security;

drop policy if exists "users read own agent tasks" on public.agent_tasks;
create policy "users read own agent tasks" on public.agent_tasks
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "users read own agent activity" on public.agent_activity_events;
create policy "users read own agent activity" on public.agent_activity_events
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "authenticated users read agent roster" on public.agent_registry;
create policy "authenticated users read agent roster" on public.agent_registry
  for select to authenticated using (true);

-- Users can read the roster and their own task/event rows, but cannot mutate agent configuration or task records.
grant usage on schema public to authenticated;
grant select on public.agent_registry to authenticated;
revoke insert, update, delete on public.agent_registry from authenticated;
grant select on public.agent_tasks, public.agent_activity_events to authenticated;
revoke insert, update, delete on public.agent_tasks, public.agent_activity_events from authenticated;
grant all on public.agent_registry, public.agent_tasks, public.agent_activity_events to service_role;

-- Preserve admin-only registry management. The policy is permissive only for the app_metadata admin role.
drop policy if exists "admins manage agent registry" on public.agent_registry;
create policy "admins manage agent registry" on public.agent_registry
  for all to authenticated
  using ((auth.jwt()->'app_metadata'->>'role') = 'admin')
  with check ((auth.jwt()->'app_metadata'->>'role') = 'admin');

-- Ensure all 12 agent definitions exist without resetting existing enabled/config settings.
insert into public.agent_registry(agent_key,display_name,agent_group,purpose) values
('master','Master Agent','leadership','Sets objectives, policy priorities and escalation decisions.'),
('manager','Manager Agent','leadership','Plans and coordinates execution of specialist tasks.'),
('resume_intelligence','Resume Intelligence & Candidate Profiling Agent','specialist','Extracts candidate facts and requests candidate confirmation.'),
('job_search','Job Search Agent','specialist','Discovers public job leads from configured sources.'),
('job_verification','Job Verification Agent','specialist','Checks vacancy URL and records verification evidence.'),
('job_matching','Job Matching Agent','specialist','Calculates explainable candidate-to-vacancy fit.'),
('resume_writing','Resume Writing Agent','specialist','Prepares truthful vacancy-specific resume content.'),
('email_writing','Email Writing Agent','specialist','Creates recruiter email and cover-letter drafts.'),
('automatic_apply','Automatic Apply Agent','specialist','Submits only through authorised connectors and explicit approval.'),
('application_tracking','Application Tracking Agent','specialist','Validates and tracks application status events.'),
('interview','Interview Agent','specialist','Creates role-specific interview practice.'),
('fraud_detection','Fraud Detection Agent','specialist','Flags suspicious recruitment indicators.')
on conflict (agent_key) do update set
  display_name = excluded.display_name,
  agent_group = excluded.agent_group,
  purpose = excluded.purpose,
  updated_at = now();

-- Do not create or expose a public RPC that lets a user claim arbitrary tasks.
