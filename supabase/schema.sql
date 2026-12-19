-- Run this in Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text,
  full_name text,
  created_at timestamptz not null default now()
);

create table if not exists public.daily_searches (
  id uuid primary key default gen_random_uuid(),
  search_date date not null,
  jobs_found integer not null default 0,
  jobs_shortlisted integer not null default 0,
  status text not null default 'queued',
  summary text,
  created_at timestamptz not null default now()
);

create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  company text not null,
  title text not null,
  location text,
  work_mode text,
  salary_min_lpa numeric,
  salary_max_lpa numeric,
  salary_label text,
  experience_label text,
  source text,
  source_url text not null unique,
  posted_at timestamptz,
  client_name text,
  description text,
  match_score integer,
  status text not null default 'unverified',
  daily_search_id uuid references public.daily_searches(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id uuid references public.jobs(id) on delete set null,
  status text not null default 'draft',
  form_data jsonb not null default '{}'::jsonb,
  resume_path text,
  cover_letter text,
  email_to text,
  email_subject text,
  email_body text,
  approved_at timestamptz,
  submitted_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  application_id uuid references public.applications(id) on delete set null,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.daily_searches enable row level security;
alter table public.jobs enable row level security;
alter table public.applications enable row level security;
alter table public.activity_logs enable row level security;

-- Daily search/job records are visible to authenticated users in this single-user starter.
create policy "authenticated can read daily searches" on public.daily_searches for select to authenticated using (true);
create policy "authenticated can read jobs" on public.jobs for select to authenticated using (true);
create policy "users manage own profile" on public.profiles for all to authenticated using (auth.uid() = id) with check (auth.uid() = id);
create policy "users read own applications" on public.applications for select to authenticated using (auth.uid() = user_id);
create policy "users insert own applications" on public.applications for insert to authenticated with check (auth.uid() = user_id);
create policy "users update own applications" on public.applications for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "users read own activity" on public.activity_logs for select to authenticated using (auth.uid() = user_id);

-- Create a profile row after signup.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username) values (new.id, new.raw_user_meta_data->>'username');
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();
