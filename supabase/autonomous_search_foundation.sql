-- MADHU CAREER AI: per-user autonomous search foundation
-- Run AFTER schema.sql, role_resume_module.sql and email_approval_integration.sql.
create table if not exists public.user_automation_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default false,
  autonomous_submission_enabled boolean not null default false,
  selected_countries text[] not null default array['India']::text[],
  remote_only boolean not null default false,
  minimum_salary numeric,
  salary_currency text not null default 'INR',
  max_applications_per_day integer not null default 5 check (max_applications_per_day between 0 and 50),
  allowed_channels text[] not null default array['job_board']::text[],
  consented_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint autonomous_submit_requires_optin check (not autonomous_submission_enabled or (enabled and consented_at is not null))
);

create table if not exists public.job_matches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  matched_role text not null,
  match_score integer check (match_score between 0 and 100),
  match_reasons jsonb not null default '[]'::jsonb,
  status text not null default 'discovered' check (status in ('discovered','qualified','document_queued','application_queued','submitted','rejected','blocked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, job_id)
);

alter table public.user_automation_settings enable row level security;
alter table public.job_matches enable row level security;
drop policy if exists "users manage own automation settings" on public.user_automation_settings;
create policy "users manage own automation settings" on public.user_automation_settings
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "users read own job matches" on public.job_matches;
create policy "users read own job matches" on public.job_matches
  for select to authenticated using (auth.uid() = user_id);

create index if not exists job_matches_user_status_created_idx
  on public.job_matches(user_id, status, created_at desc);
create index if not exists user_automation_enabled_idx
  on public.user_automation_settings(enabled) where enabled = true;

-- Only service-role automation should write job_matches. No authenticated insert/update policy is granted.
