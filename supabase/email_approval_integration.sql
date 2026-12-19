-- MADHU CAREER AI: per-user Gmail OAuth + explicit email approval + audit trail
-- Run in Supabase SQL Editor after schema.sql and role_resume_module.sql.

create table if not exists public.user_email_connections (
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('google')),
  provider_email text not null,
  refresh_token_encrypted text not null,
  scopes text,
  connected_at timestamptz not null default now(),
  primary key (user_id, provider)
);

alter table public.user_email_connections enable row level security;
drop policy if exists "users manage own email connections" on public.user_email_connections;
create policy "users manage own email connections" on public.user_email_connections
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

alter table public.applications add column if not exists email_sent_at timestamptz;
alter table public.applications add column if not exists provider_message_id text;
alter table public.applications add column if not exists email_error text;

-- Users need to create their own audit events; they can only read their own events.
drop policy if exists "users insert own activity" on public.activity_logs;
create policy "users insert own activity" on public.activity_logs
  for insert to authenticated with check (auth.uid() = user_id);

create index if not exists applications_user_status_created_idx
  on public.applications(user_id, status, created_at desc);
create index if not exists activity_logs_application_created_idx
  on public.activity_logs(application_id, created_at desc);
