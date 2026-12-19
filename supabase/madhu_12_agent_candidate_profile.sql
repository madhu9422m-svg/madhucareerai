
-- MADHU CAREER AI: 12-agent registry + verified candidate profile pipeline
-- Run AFTER schema.sql, role_resume_module.sql, email integration and automation_admin.sql.
create table if not exists public.candidate_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  profile_json jsonb not null default '{}'::jsonb,
  confirmed_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.candidate_profile_versions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  resume_id uuid references public.master_resumes(id) on delete set null,
  profile_json jsonb not null,
  confirmed_at timestamptz not null default now()
);
alter table public.candidate_profiles enable row level security;
alter table public.candidate_profile_versions enable row level security;
drop policy if exists "users manage own candidate profile" on public.candidate_profiles;
create policy "users manage own candidate profile" on public.candidate_profiles
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "users read own candidate profile versions" on public.candidate_profile_versions;
create policy "users read own candidate profile versions" on public.candidate_profile_versions
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "users insert own candidate profile versions" on public.candidate_profile_versions;
create policy "users insert own candidate profile versions" on public.candidate_profile_versions
  for insert to authenticated with check (auth.uid() = user_id);

create table if not exists public.agent_registry (
  agent_key text primary key,
  display_name text not null,
  agent_group text not null check (agent_group in ('leadership','specialist')),
  purpose text not null,
  enabled boolean not null default true,
  status text not null default 'configured',
  config_json jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.agent_registry enable row level security;
drop policy if exists "admins manage agent registry" on public.agent_registry;
create policy "admins manage agent registry" on public.agent_registry
  for all to authenticated
  using ((auth.jwt()->'app_metadata'->>'role') = 'admin')
  with check ((auth.jwt()->'app_metadata'->>'role') = 'admin');

insert into public.agent_registry(agent_key,display_name,agent_group,purpose) values
('master','Master Agent','leadership','Sets objectives, policy priorities and escalation decisions.'),
('manager','Manager Agent','leadership','Dispatches tasks, supervises specialist agents, queues, retries and health.'),
('resume_intelligence','Resume Intelligence & Candidate Profiling Agent','specialist','Parses the uploaded master resume, extracts candidate facts and requests user verification.'),
('job_search','Job Search Agent','specialist','Discovers job leads from enabled and authorised sources.'),
('job_verification','Job Verification Agent','specialist','Checks employer, vacancy status, source and freshness.'),
('job_matching','Job Matching Agent','specialist','Scores verified vacancies against the confirmed candidate profile and preferences.'),
('resume_writing','Resume Writing Agent','specialist','Creates truthful vacancy-specific ATS resumes without altering the master resume.'),
('email_writing','Email Writing Agent','specialist','Drafts cover letters and recruiter messages; sending is controlled by consent gates.'),
('automatic_apply','Automatic Apply Agent','specialist','Submits applications only through permitted, authorised and consented methods.'),
('application_tracking','Application Tracking Agent','specialist','Tracks attempts, confirmations, outcomes and status history.'),
('interview','Interview Agent','specialist','Creates job-specific interview preparation and practice.'),
('fraud_detection','Fraud Detection Agent','specialist','Flags suspicious employers, domains, payment demands and unsafe requests.')
on conflict (agent_key) do update set display_name=excluded.display_name, agent_group=excluded.agent_group, purpose=excluded.purpose;

create table if not exists public.agent_audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references auth.users(id) on delete set null,
  agent_key text references public.agent_registry(agent_key) on delete set null,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.agent_audit_events enable row level security;
drop policy if exists "admins read agent audit events" on public.agent_audit_events;
create policy "admins read agent audit events" on public.agent_audit_events
  for select to authenticated using ((auth.jwt()->'app_metadata'->>'role') = 'admin');

drop policy if exists "users insert own activity logs" on public.activity_logs;
create policy "users insert own activity logs" on public.activity_logs
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "admins insert agent audit events" on public.agent_audit_events;
create policy "admins insert agent audit events" on public.agent_audit_events
  for insert to authenticated with check ((auth.jwt()->'app_metadata'->>'role') = 'admin');
