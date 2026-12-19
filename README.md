# MADHU CAREER AI

AI-assisted career automation platform built with Next.js, TypeScript and Supabase. The platform uses a 12-agent roster coordinated by the Master Agent and Manager Agent. **Automation scheduling is Supabase-native; n8n is not required.**

## Current automation implementation
- Supabase Cron triggers `supabase/functions/madhu-automation` every 15 minutes.
- The Edge Function calls the protected Next.js automation endpoint.
- Supabase Postgres stores user preferences, agent tasks and user-visible agent activity.
- Current scheduled pipeline: Master/Manager orchestration, job discovery and AI job matching.
- Remaining agents are registered in the workforce and task ledger; individual execution handlers and verified connectors are still being implemented. Do not treat configured agents as completed capabilities.
- Application submission remains disabled. Email and portal actions must retain user approval and supported connector checks.

## Local setup (Windows PowerShell)
1. Extract the project.
2. Open PowerShell in the folder containing `package.json`.
3. Run `npm.cmd install`.
4. Copy `.env.example` to `.env.local` and fill the real values.
5. Run `npm.cmd run dev` and open `http://localhost:3000`.
6. Run `npm.cmd run build` to test production compilation.

## Environment variables
Required for job discovery:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or legacy anon key)
- `SUPABASE_SERVICE_ROLE_KEY` (server-only; never expose to browser)
- `TAVILY_API_KEY`
- `AI_API_BASE_URL`, `AI_API_KEY`, `AI_MODEL`

Scheduled automation:
- `APP_URL`
- `SUPABASE_AUTOMATION_SECRET` (same value in Vercel and Supabase Edge Function secrets)
- Supabase Vault values `project_url` and `service_role_key` for Cron to invoke the Edge Function.

Google OAuth / Gmail:
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `EMAIL_TOKEN_ENCRYPTION_KEY`

Never commit `.env.local` or share secret keys in chat.

## Supabase migration order
Use the existing prerequisite schema scripts and then apply:
1. `supabase/schema.sql`
2. `supabase/role_resume_module.sql`
3. `supabase/email_approval_integration.sql`
4. `supabase/autonomous_search_foundation.sql`
5. `supabase/automation_admin.sql`
6. `supabase/madhu_12_agent_candidate_profile.sql`
7. `supabase/madhu_supabase_autonomy.sql`

If your database already has some tables or policies, inspect the existing state before rerunning older migrations. Back up production data first.

## Deploy Supabase scheduler
See `MADHU_SUPABASE_AUTOMATION_SETUP.md` and `supabase/schedule_automation.sql`.

1. Install/login to Supabase CLI and link the project.
2. Deploy: `supabase functions deploy madhu-automation`.
3. Set Edge Function secrets: `supabase secrets set MADHU_APP_URL=https://YOUR_VERCEL_DOMAIN SUPABASE_AUTOMATION_SECRET=YOUR_LONG_RANDOM_SECRET`.
4. Add the same secret as a Vercel Environment Variable, together with `APP_URL` and all required AI/search/Supabase variables.
5. Store the project URL and service-role key in Supabase Vault.
6. Run `supabase/schedule_automation.sql` in Supabase SQL Editor.
7. Monitor Supabase Cron run history and Edge Function logs.

A 15-minute schedule means the scheduler checks for work every 15 minutes. The current worker processes up to five opted-in user accounts per tick and rotates users by `last_run_at`; actual completion depends on provider response time, quotas and execution limits.

## Access boundaries
- User dashboard: personal profile, job search, agent tasks, documents and applications.
- Admin dashboard: platform configuration, agent registry, service readiness, user administration, security and audit controls.
- RLS scopes candidate data, tasks and activity events to the authenticated owner.
- Service-role credentials remain server-side.

## Build and verification
Run `npm.cmd run build`. A successful local build is required before Vercel deployment. Also test authentication, profile confirmation, role selection, RLS, scheduled Cron execution and user data isolation in the actual Supabase project.
