# MADHU CAREER AI — Supabase automation patch (no n8n)

This patch prepares the existing project for scheduled job discovery. It does **not** deploy services or activate automation by itself.

## 1. Apply database migrations in this exact order
Open Supabase → SQL Editor. Run each file separately, wait for success, and save the result before continuing:

1. `supabase/schema.sql`
2. `supabase/role_resume_module.sql`
3. `supabase/email_approval_integration.sql`
4. `supabase/automation_admin.sql`
5. `supabase/autonomous_search_foundation.sql`
6. `supabase/madhu_12_agent_candidate_profile.sql`
7. `supabase/madhu_supabase_autonomy.sql`

Do not run the old `madhu_full_repair.sql` or `madhu_auto_repair.sql` as a substitute for this sequence. They are separate repair scripts and may overlap existing schema. Back up the database before applying migrations to a database containing production data. If a migration fails, stop and share the exact error; do not blindly rerun destructive SQL.

## 2. Deploy the Supabase Edge Function
From the project root in PowerShell, with Supabase CLI installed and the correct project linked:

```powershell
supabase login
supabase link --project-ref YOUR_SUPABASE_PROJECT_REF
supabase functions deploy madhu-automation
```

Set the Edge Function secrets (replace placeholders locally; never share the values):

```powershell
supabase secrets set MADHU_APP_URL=https://YOUR_VERCEL_DOMAIN SUPABASE_AUTOMATION_SECRET=YOUR_LONG_RANDOM_SECRET
```

`MADHU_APP_URL` must be the deployed app origin only (no `/api/automation/run` suffix). `SUPABASE_AUTOMATION_SECRET` must exactly match the Vercel value.

## 3. Configure Vercel environment variables
In Vercel → Project → Settings → Environment Variables, configure these server-side values:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or the compatible anon key variable used by this project)
- `SUPABASE_SERVICE_ROLE_KEY` (server-only; never prefix with `NEXT_PUBLIC_`)
- `AI_API_BASE_URL`
- `AI_API_KEY`
- `AI_MODEL`
- `TAVILY_API_KEY`
- `SUPABASE_AUTOMATION_SECRET`
- `APP_URL` (your deployed site origin)

Use credentials from your own Supabase, AI provider and Tavily accounts. Do not paste secrets into chat, source code, screenshots, or Git. Redeploy Vercel after changing environment variables.

## 4. Store the Supabase URL and service-role key in Vault
In Supabase Dashboard → Integrations → Vault (or the Vault secrets UI), create these two secrets:

- Name: `project_url`; value: `https://YOUR_SUPABASE_PROJECT_REF.supabase.co`
- Name: `service_role_key`; value: your Supabase service-role key

Do not put the real key in a committed SQL file. The scheduling SQL reads these values from Vault.

## 5. Schedule and verify the 15-minute Cron job
After the Edge Function is deployed and both Vault secrets exist, run:

`supabase/schedule_automation.sql`

Then run:

`supabase/verify_automation_setup.sql`

The verification output should show the required tables, Vault secrets and Cron job as ready, and `registered_agents = 12`. Check Supabase → Integrations → Cron for run history and Edge Functions → `madhu-automation` → Logs for dispatcher logs. A Cron row alone does not prove the app endpoint or AI provider succeeded.

## 6. Finish candidate onboarding in the app
For each user:
1. Sign in and upload the basic resume.
2. Review the extracted name, experience, education and skills; correct errors.
3. Confirm/save the candidate profile.
4. Open Resume & roles and select the job roles.
5. Enter the countries to search (and any other available preferences), then save.
6. Only after the checks above pass, turn on **Autonomous job discovery**.

The current scheduled backend runs Master/Manager coordination plus Job Search and AI Job Matching. Other specialist agents remain staged until their individual execution handlers/connectors are implemented and tested. Jobs are initially marked unverified. This patch does not enable automatic portal submissions or send applications. Gmail OAuth is separate and is not required for job discovery.

## 7. Expected first run
The first run is on the next 15-minute Cron tick after the user has enabled discovery and has a confirmed profile plus selected roles. Check the Cron run result, Edge Function logs, Vercel function logs, and the user's Agent activity / Job discoveries. If no jobs appear, inspect the first failed task or log; do not infer that the schedule is working from the dashboard toggle alone.

## Security notes
- Keep service-role keys server-side only.
- Do not disable RLS to fix permission errors.
- User-owned profile/settings/activity rows must remain isolated by `auth.uid() = user_id` policies.
- Never let public signup assign admin privileges.
- Application submission stays disabled; no CAPTCHA/MFA bypass or false candidate declarations.
