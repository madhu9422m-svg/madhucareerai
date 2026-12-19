-- MADHU CAREER AI: multi-user role selection + master resume module
-- Run AFTER supabase/schema.sql in Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.job_roles (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  title text not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique(category, title)
);

create table if not exists public.user_selected_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role_id uuid not null references public.job_roles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id, role_id)
);

create table if not exists public.master_resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  file_name text not null,
  storage_path text not null unique,
  mime_type text not null,
  file_size bigint not null check (file_size > 0 and file_size <= 10485760),
  is_current boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.resume_extracted_data (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  master_resume_id uuid not null references public.master_resumes(id) on delete cascade,
  extracted_json jsonb not null default '{}'::jsonb,
  user_verified boolean not null default false,
  created_at timestamptz not null default now(),
  unique(user_id, master_resume_id)
);

create table if not exists public.generated_resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role_id uuid not null references public.job_roles(id) on delete cascade,
  master_resume_id uuid references public.master_resumes(id) on delete set null,
  status text not null default 'not_generated' check (status in ('not_generated','queued','processing','ready','failed')),
  pdf_storage_path text,
  docx_storage_path text,
  content_json jsonb not null default '{}'::jsonb,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, role_id, version)
);

create table if not exists public.resume_versions (
  id uuid primary key default gen_random_uuid(),
  generated_resume_id uuid not null references public.generated_resumes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  version integer not null,
  content_json jsonb not null default '{}'::jsonb,
  pdf_storage_path text,
  docx_storage_path text,
  created_at timestamptz not null default now(),
  unique(generated_resume_id, version)
);

alter table public.job_roles enable row level security;
alter table public.user_selected_roles enable row level security;
alter table public.master_resumes enable row level security;
alter table public.resume_extracted_data enable row level security;
alter table public.generated_resumes enable row level security;
alter table public.resume_versions enable row level security;

-- Role directory is readable by signed-in users. Only trusted app_metadata admins can edit it.
create policy "authenticated users read active job roles" on public.job_roles
  for select to authenticated using (active = true or (auth.jwt()->'app_metadata'->>'role') = 'admin');
create policy "platform admins manage job roles" on public.job_roles
  for all to authenticated
  using ((auth.jwt()->'app_metadata'->>'role') = 'admin')
  with check ((auth.jwt()->'app_metadata'->>'role') = 'admin');

create policy "users manage own selected roles" on public.user_selected_roles
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "users manage own master resumes" on public.master_resumes
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "users manage own extracted resume data" on public.resume_extracted_data
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "users manage own generated resumes" on public.generated_resumes
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "users manage own resume versions" on public.resume_versions
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Private storage bucket. Each object path must start with the authenticated user's UUID.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('career-resumes', 'career-resumes', false, 10485760,
  array['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do update set public = false, file_size_limit = 10485760;

create policy "users read own resume files" on storage.objects
  for select to authenticated using (bucket_id = 'career-resumes' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "users upload own resume files" on storage.objects
  for insert to authenticated with check (bucket_id = 'career-resumes' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "users update own resume files" on storage.objects
  for update to authenticated using (bucket_id = 'career-resumes' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'career-resumes' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "users delete own resume files" on storage.objects
  for delete to authenticated using (bucket_id = 'career-resumes' and (storage.foldername(name))[1] = auth.uid()::text);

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
on conflict(category, title) do nothing;
