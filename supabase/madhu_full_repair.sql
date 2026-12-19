-- MADHU CAREER AI FULL REPAIR MIGRATION
-- Run once in Supabase Dashboard > SQL Editor. Safe to re-run; does not delete user data.
create extension if not exists pgcrypto;

create table if not exists public.profiles (id uuid primary key references auth.users(id) on delete cascade, username text, full_name text, created_at timestamptz not null default now());
alter table public.profiles add column if not exists role text not null default 'user';
create table if not exists public.daily_searches (id uuid primary key default gen_random_uuid(), search_date date not null default current_date, jobs_found integer not null default 0, jobs_shortlisted integer not null default 0, status text not null default 'queued', summary text, created_at timestamptz not null default now());
create table if not exists public.jobs (id uuid primary key default gen_random_uuid(), company text not null, title text not null, location text, work_mode text, salary_min_lpa numeric, salary_max_lpa numeric, salary_label text, experience_label text, source text, source_url text not null unique, posted_at timestamptz, client_name text, description text, match_score integer, status text not null default 'unverified', daily_search_id uuid references public.daily_searches(id) on delete set null, created_at timestamptz not null default now());
create table if not exists public.applications (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, job_id uuid references public.jobs(id) on delete set null, status text not null default 'draft', form_data jsonb not null default '{}'::jsonb, resume_path text, cover_letter text, email_to text, email_subject text, email_body text, approved_at timestamptz, submitted_at timestamptz, created_at timestamptz not null default now());
create table if not exists public.activity_logs (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade, application_id uuid references public.applications(id) on delete set null, action text not null, details jsonb not null default '{}'::jsonb, created_at timestamptz not null default now());
create table if not exists public.job_roles (id uuid primary key default gen_random_uuid(), category text not null, title text not null, active boolean not null default true, created_at timestamptz not null default now(), unique(category,title));
create table if not exists public.user_selected_roles (user_id uuid not null references auth.users(id) on delete cascade, role_id uuid not null references public.job_roles(id) on delete cascade, created_at timestamptz not null default now(), primary key(user_id,role_id));
create table if not exists public.master_resumes (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, file_name text not null, storage_path text not null unique, mime_type text not null, file_size bigint not null check(file_size>0 and file_size<=10485760), is_current boolean not null default true, created_at timestamptz not null default now());
create table if not exists public.resume_extracted_data (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, master_resume_id uuid not null references public.master_resumes(id) on delete cascade, extracted_json jsonb not null default '{}'::jsonb, user_verified boolean not null default false, created_at timestamptz not null default now(), unique(user_id,master_resume_id));
create table if not exists public.generated_resumes (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, role_id uuid not null references public.job_roles(id) on delete cascade, master_resume_id uuid references public.master_resumes(id) on delete set null, status text not null default 'not_generated' check(status in ('not_generated','queued','processing','ready','failed')), pdf_storage_path text, docx_storage_path text, content_json jsonb not null default '{}'::jsonb, version integer not null default 1, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(user_id,role_id,version));
create table if not exists public.resume_versions (id uuid primary key default gen_random_uuid(), generated_resume_id uuid not null references public.generated_resumes(id) on delete cascade, user_id uuid not null references auth.users(id) on delete cascade, version integer not null, content_json jsonb not null default '{}'::jsonb, pdf_storage_path text, docx_storage_path text, created_at timestamptz not null default now(), unique(generated_resume_id,version));
create table if not exists public.user_email_connections (user_id uuid not null references auth.users(id) on delete cascade, provider text not null check(provider in ('google')), provider_email text not null, refresh_token_encrypted text not null, scopes text, connected_at timestamptz not null default now(), primary key(user_id,provider));
alter table public.applications add column if not exists email_sent_at timestamptz;
alter table public.applications add column if not exists provider_message_id text;
alter table public.applications add column if not exists email_error text;

-- Enable RLS and recreate named policies so this migration is repeatable.
alter table public.profiles enable row level security;
alter table public.daily_searches enable row level security;
alter table public.jobs enable row level security;
alter table public.applications enable row level security;
alter table public.activity_logs enable row level security;
alter table public.job_roles enable row level security;
alter table public.user_selected_roles enable row level security;
alter table public.master_resumes enable row level security;
alter table public.resume_extracted_data enable row level security;
alter table public.generated_resumes enable row level security;
alter table public.resume_versions enable row level security;
alter table public.user_email_connections enable row level security;

-- Profile access: users can only maintain their own non-admin profile.
-- Admin authority comes ONLY from auth.users.raw_app_meta_data (app_metadata),
-- never from the client-editable profiles.role column or user_metadata.
drop policy if exists "users manage own profile" on public.profiles;
drop policy if exists "users read own profile" on public.profiles;
drop policy if exists "users insert own profile" on public.profiles;
drop policy if exists "users update own profile" on public.profiles;
drop policy if exists "admins read all profiles" on public.profiles;
create policy "users read own profile" on public.profiles
  for select to authenticated using (auth.uid() = id);
create policy "admins read all profiles" on public.profiles
  for select to authenticated using ((auth.jwt()->'app_metadata'->>'role') = 'admin');
create policy "users insert own profile" on public.profiles
  for insert to authenticated with check (auth.uid() = id and role = 'user');
create policy "users update own profile" on public.profiles
  for update to authenticated using (auth.uid() = id and role = 'user')
  with check (auth.uid() = id and role = 'user');
grant select, insert, update on public.profiles to authenticated;
drop policy if exists "authenticated can read daily searches" on public.daily_searches;
create policy "authenticated can read daily searches" on public.daily_searches for select to authenticated using(true);
drop policy if exists "authenticated can read jobs" on public.jobs;
create policy "authenticated can read jobs" on public.jobs for select to authenticated using(true);
drop policy if exists "users read own applications" on public.applications;
create policy "users read own applications" on public.applications for select to authenticated using(auth.uid()=user_id);
drop policy if exists "users insert own applications" on public.applications;
create policy "users insert own applications" on public.applications for insert to authenticated with check(auth.uid()=user_id);
drop policy if exists "users update own applications" on public.applications;
create policy "users update own applications" on public.applications for update to authenticated using(auth.uid()=user_id) with check(auth.uid()=user_id);
drop policy if exists "users read own activity" on public.activity_logs;
create policy "users read own activity" on public.activity_logs for select to authenticated using(auth.uid()=user_id);
drop policy if exists "users insert own activity" on public.activity_logs;
create policy "users insert own activity" on public.activity_logs for insert to authenticated with check(auth.uid()=user_id);
drop policy if exists "authenticated users read active job roles" on public.job_roles;
create policy "authenticated users read active job roles" on public.job_roles for select to authenticated using(active=true or (auth.jwt()->'app_metadata'->>'role')='admin');
drop policy if exists "platform admins manage job roles" on public.job_roles;
create policy "platform admins manage job roles" on public.job_roles for all to authenticated using((auth.jwt()->'app_metadata'->>'role')='admin') with check((auth.jwt()->'app_metadata'->>'role')='admin');
drop policy if exists "users manage own selected roles" on public.user_selected_roles;
create policy "users manage own selected roles" on public.user_selected_roles for all to authenticated using(auth.uid()=user_id) with check(auth.uid()=user_id);
drop policy if exists "users manage own master resumes" on public.master_resumes;
create policy "users manage own master resumes" on public.master_resumes for all to authenticated using(auth.uid()=user_id) with check(auth.uid()=user_id);
drop policy if exists "users manage own extracted resume data" on public.resume_extracted_data;
create policy "users manage own extracted resume data" on public.resume_extracted_data for all to authenticated using(auth.uid()=user_id) with check(auth.uid()=user_id);
drop policy if exists "users manage own generated resumes" on public.generated_resumes;
create policy "users manage own generated resumes" on public.generated_resumes for all to authenticated using(auth.uid()=user_id) with check(auth.uid()=user_id);
drop policy if exists "users manage own resume versions" on public.resume_versions;
create policy "users manage own resume versions" on public.resume_versions for all to authenticated using(auth.uid()=user_id) with check(auth.uid()=user_id);
drop policy if exists "users manage own email connections" on public.user_email_connections;
create policy "users manage own email connections" on public.user_email_connections for all to authenticated using(auth.uid()=user_id) with check(auth.uid()=user_id);

-- Protect the admin role column from client-side self-promotion.
create or replace function public.prevent_profile_role_change()
returns trigger language plpgsql as $$
begin
  if new.role is distinct from old.role and auth.role() = 'authenticated' then
    raise exception 'Only a trusted administrator may change account roles';
  end if;
  return new;
end;
$$;
drop trigger if exists prevent_profile_role_change_trigger on public.profiles;
create trigger prevent_profile_role_change_trigger before update on public.profiles
for each row execute procedure public.prevent_profile_role_change();

-- Private resume bucket. A user's object key must begin with their auth UUID.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('career-resumes','career-resumes',false,10485760,array['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document']) on conflict(id) do update set public=false,file_size_limit=10485760,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "users read own resume files" on storage.objects;
create policy "users read own resume files" on storage.objects for select to authenticated using(bucket_id='career-resumes' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "users upload own resume files" on storage.objects;
create policy "users upload own resume files" on storage.objects for insert to authenticated with check(bucket_id='career-resumes' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "users update own resume files" on storage.objects;
create policy "users update own resume files" on storage.objects for update to authenticated using(bucket_id='career-resumes' and (storage.foldername(name))[1]=auth.uid()::text) with check(bucket_id='career-resumes' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "users delete own resume files" on storage.objects;
create policy "users delete own resume files" on storage.objects for delete to authenticated using(bucket_id='career-resumes' and (storage.foldername(name))[1]=auth.uid()::text);

insert into public.job_roles(category, title) values
('IT & Software Development','Software Engineer'),('IT & Software Development','Java Developer'),('IT & Software Development','Python Developer'),('IT & Software Development','Full Stack Developer'),('IT & Software Development','Frontend Developer'),('IT & Software Development','Backend Developer'),('IT & Software Development','Web Developer'),('IT & Software Development','Mobile App Developer'),('IT & Software Development','QA Engineer'),('IT & Software Development','Software Tester'),('IT & Software Development','Automation Tester'),('IT & Software Development','Technical Support Engineer'),
('Cybersecurity & Networking','SOC Analyst'),('Cybersecurity & Networking','Cybersecurity Analyst'),('Cybersecurity & Networking','VAPT Engineer'),('Cybersecurity & Networking','Penetration Tester'),('Cybersecurity & Networking','Network Security Engineer'),('Cybersecurity & Networking','Security Engineer'),('Cybersecurity & Networking','Cloud Security Engineer'),('Cybersecurity & Networking','Security Operations Analyst'),('Cybersecurity & Networking','Incident Responder'),('Cybersecurity & Networking','Threat Hunter'),('Cybersecurity & Networking','Vulnerability Analyst'),('Cybersecurity & Networking','Network Engineer'),('Cybersecurity & Networking','NOC Engineer'),
('Cloud, DevOps & Infrastructure','AWS Engineer'),('Cloud, DevOps & Infrastructure','Azure Engineer'),('Cloud, DevOps & Infrastructure','GCP Engineer'),('Cloud, DevOps & Infrastructure','Cloud Administrator'),('Cloud, DevOps & Infrastructure','Cloud Architect'),('Cloud, DevOps & Infrastructure','DevOps Engineer'),('Cloud, DevOps & Infrastructure','Site Reliability Engineer'),('Cloud, DevOps & Infrastructure','Linux Administrator'),('Cloud, DevOps & Infrastructure','Windows Administrator'),('Cloud, DevOps & Infrastructure','System Administrator'),('Cloud, DevOps & Infrastructure','IT Support Engineer'),('Cloud, DevOps & Infrastructure','Desktop Support Engineer'),
('AI, Data & Analytics','Data Analyst'),('AI, Data & Analytics','Business Analyst'),('AI, Data & Analytics','Data Scientist'),('AI, Data & Analytics','Data Engineer'),('AI, Data & Analytics','Machine Learning Engineer'),('AI, Data & Analytics','AI Engineer'),('AI, Data & Analytics','Generative AI Engineer'),('AI, Data & Analytics','BI Developer'),('AI, Data & Analytics','Power BI Developer'),('AI, Data & Analytics','Tableau Developer'),('AI, Data & Analytics','SQL Developer'),('AI, Data & Analytics','Database Administrator'),
('Finance, Banking & Accounting','Accountant'),('Finance, Banking & Accounting','Financial Analyst'),('Finance, Banking & Accounting','Accounts Executive'),('Finance, Banking & Accounting','Bank PO'),('Finance, Banking & Accounting','Bank Clerk'),('Finance, Banking & Accounting','Credit Analyst'),('Finance, Banking & Accounting','Auditor'),
('Sales, Marketing & Business Development','Sales Executive'),('Sales, Marketing & Business Development','Business Development Executive'),('Sales, Marketing & Business Development','Business Development Manager'),('Sales, Marketing & Business Development','Digital Marketing Executive'),('Sales, Marketing & Business Development','SEO Specialist'),('Sales, Marketing & Business Development','Social Media Manager'),('Sales, Marketing & Business Development','Marketing Analyst'),
('HR & Administration','HR Executive'),('HR & Administration','HR Manager'),('HR & Administration','Talent Acquisition Specialist'),('HR & Administration','Recruiter'),('HR & Administration','Payroll Executive'),('HR & Administration','Admin Executive'),
('Customer Support & BPO','Customer Support Executive'),('Customer Support & BPO','Technical Support Executive'),('Customer Support & BPO','Service Desk Analyst'),('Customer Support & BPO','Process Associate'),('Customer Support & BPO','Chat Support Executive'),('Customer Support & BPO','Customer Success Manager'),
('Engineering & Manufacturing','Mechanical Engineer'),('Engineering & Manufacturing','Electrical Engineer'),('Engineering & Manufacturing','Civil Engineer'),('Engineering & Manufacturing','Electronics Engineer'),('Engineering & Manufacturing','Production Engineer'),('Engineering & Manufacturing','Quality Engineer'),('Engineering & Manufacturing','Maintenance Engineer'),('Engineering & Manufacturing','CAD Engineer'),
('Healthcare & Pharmaceuticals','Doctor'),('Healthcare & Pharmaceuticals','Nurse'),('Healthcare & Pharmaceuticals','Pharmacist'),('Healthcare & Pharmaceuticals','Medical Coder'),('Healthcare & Pharmaceuticals','Lab Technician'),('Healthcare & Pharmaceuticals','Clinical Research Associate'),
('Education & Research','School Teacher'),('Education & Research','Lecturer'),('Education & Research','Professor'),('Education & Research','Tutor'),('Education & Research','Instructional Designer'),('Education & Research','Corporate Trainer'),('Education & Research','Research Associate'),
('Government & Public Sector','UPSC Civil Services'),('Government & Public Sector','SSC CGL'),('Government & Public Sector','SSC CHSL'),('Government & Public Sector','Railway Recruitment'),('Government & Public Sector','State Public Service Commission'),('Government & Public Sector','Police Constable'),('Government & Public Sector','Sub Inspector'),('Government & Public Sector','Defence Services'),('Government & Public Sector','PSU Engineer'),
('Logistics, Transport & Supply Chain','Logistics Executive'),('Logistics, Transport & Supply Chain','Supply Chain Analyst'),('Logistics, Transport & Supply Chain','Warehouse Executive'),('Logistics, Transport & Supply Chain','Procurement Executive'),('Logistics, Transport & Supply Chain','Inventory Controller'),('Logistics, Transport & Supply Chain','Fleet Manager'),
('Hospitality, Travel & Aviation','Hotel Manager'),('Hospitality, Travel & Aviation','Chef'),('Hospitality, Travel & Aviation','Front Office Executive'),('Hospitality, Travel & Aviation','Travel Consultant'),('Hospitality, Travel & Aviation','Cabin Crew'),('Hospitality, Travel & Aviation','Airport Operations Executive'),
('Retail, E-commerce & Operations','Retail Sales Associate'),('Retail, E-commerce & Operations','Store Manager'),('Retail, E-commerce & Operations','E-commerce Executive'),('Retail, E-commerce & Operations','Operations Executive'),('Retail, E-commerce & Operations','Inventory Executive'),
('Design, Media & Creative','Graphic Designer'),('Design, Media & Creative','UI Designer'),('Design, Media & Creative','UX Designer'),('Design, Media & Creative','Product Designer'),('Design, Media & Creative','Video Editor'),('Design, Media & Creative','Content Writer'),('Design, Media & Creative','Copywriter'),
('Legal, Compliance & Consulting','Lawyer'),('Legal, Compliance & Consulting','Legal Associate'),('Legal, Compliance & Consulting','Compliance Analyst'),('Legal, Compliance & Consulting','Risk Analyst'),('Legal, Compliance & Consulting','Management Consultant'),('Legal, Compliance & Consulting','Company Secretary'),
('Construction & Real Estate','Architect'),('Construction & Real Estate','Site Engineer'),('Construction & Real Estate','Structural Engineer'),('Construction & Real Estate','Quantity Surveyor'),('Construction & Real Estate','Real Estate Agent'),('Construction & Real Estate','Project Engineer'),
('Agriculture & Environment','Agriculture Officer'),('Agriculture & Environment','Agronomist'),('Agriculture & Environment','Farm Manager'),('Agriculture & Environment','Environmental Engineer'),('Agriculture & Environment','Sustainability Analyst'),
('Skilled Trades & Technical Services','Electrician'),('Skilled Trades & Technical Services','Plumber'),('Skilled Trades & Technical Services','Welder'),('Skilled Trades & Technical Services','Fitter'),('Skilled Trades & Technical Services','HVAC Technician'),('Skilled Trades & Technical Services','Automobile Technician'),('Skilled Trades & Technical Services','Carpenter'),
('Emerging & Other Careers','Project Manager'),('Emerging & Other Careers','Product Manager'),('Emerging & Other Careers','Scrum Master'),('Emerging & Other Careers','Blockchain Developer'),('Emerging & Other Careers','Robotics Engineer'),('Emerging & Other Careers','IoT Engineer'),('Emerging & Other Careers','Renewable Energy Engineer')
on conflict(category, title) do update set active = true;

-- Basic table privileges for signed-in users; RLS still controls row access.
grant select on public.job_roles to authenticated;
grant select,insert,update,delete on public.user_selected_roles, public.master_resumes, public.resume_extracted_data, public.generated_resumes, public.resume_versions, public.user_email_connections to authenticated;
grant select on public.jobs, public.daily_searches to authenticated;
grant select,insert,update on public.applications to authenticated;
grant select,insert on public.activity_logs to authenticated;
notify pgrst, 'reload schema';


-- Automatically create a profile using the name supplied at registration.
-- This does not grant administrator privileges.
create or replace function public.handle_new_user_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
  v_username text;
begin
  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), '')
  );
  v_username := coalesce(
    nullif(trim(new.raw_user_meta_data->>'username'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), '')
  );
  insert into public.profiles(id, username, full_name, role)
  values (new.id, v_username, v_name, 'user')
  on conflict (id) do update
    set username = coalesce(public.profiles.username, excluded.username),
        full_name = coalesce(public.profiles.full_name, excluded.full_name);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
after insert on auth.users
for each row execute procedure public.handle_new_user_profile();

-- Backfill profiles for accounts that existed before this migration.
insert into public.profiles(id, username, full_name, role)
select u.id,
       coalesce(nullif(trim(u.raw_user_meta_data->>'username'), ''), nullif(split_part(coalesce(u.email, ''), '@', 1), '')),
       coalesce(nullif(trim(u.raw_user_meta_data->>'full_name'), ''), nullif(trim(u.raw_user_meta_data->>'name'), ''), nullif(split_part(coalesce(u.email, ''), '@', 1), '')),
       'user'
from auth.users u
on conflict (id) do update
  set username = coalesce(public.profiles.username, excluded.username),
      full_name = coalesce(public.profiles.full_name, excluded.full_name);

notify pgrst, 'reload schema';


-- V5: role-discovery audit records. The table stores counts and summaries only,
-- never raw email contents, API credentials, or private user resumes.
create table if not exists public.role_discovery_runs (
  id uuid primary key default gen_random_uuid(),
  triggered_by uuid references auth.users(id) on delete set null,
  source_count integer not null default 0,
  roles_added integer not null default 0,
  status text not null check (status in ('completed','failed')),
  summary text,
  created_at timestamptz not null default now()
);
alter table public.role_discovery_runs enable row level security;
drop policy if exists "admins read role discovery runs" on public.role_discovery_runs;
create policy "admins read role discovery runs" on public.role_discovery_runs
  for select to authenticated using ((auth.jwt()->'app_metadata'->>'role')='admin');
drop policy if exists "admins insert role discovery runs" on public.role_discovery_runs;
create policy "admins insert role discovery runs" on public.role_discovery_runs
  for insert to authenticated with check (
    auth.uid()=triggered_by and (auth.jwt()->'app_metadata'->>'role')='admin'
  );
grant select,insert on public.role_discovery_runs to authenticated;
grant insert,update,delete on public.job_roles to authenticated;
notify pgrst, 'reload schema';
