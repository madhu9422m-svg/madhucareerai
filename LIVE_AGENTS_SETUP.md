# MADHU CAREER AI — Live agents patch

## What changed
Agents now hand work to each other automatically and start the moment work is queued.

    job_search -> job_verification -> fraud_detection -> job_matching -> resume_writing + email_writing (drafts)

- Risky or blocked vacancies stop the chain. Low matches (< 50) get no drafts.
- Every step is idempotent, so a cycle never duplicates work. Failed tasks retry up to 3 times, 1 minute apart. Tasks stuck in "running" for 10 minutes are recovered.
- Start paths: dashboard "Run my agents now" button, DB trigger (instant), every-minute cron, 15-minute discovery cycle.
- The dashboard feed updates live (Supabase Realtime, with 10-second polling as fallback).
- **automatic_apply stays behind your explicit approval.** Drafts wait in the Approval centre; nothing is submitted or emailed without you.

## Install (about 10 minutes)
1. Unzip this patch over your project folder (it only adds/replaces the files listed in the zip).
2. Vercel: redeploy. No new environment variables are needed.
3. Supabase -> Integrations -> Vault: create two secrets
   - `madhu_app_url` = your Vercel origin, e.g. https://your-app.vercel.app
   - `madhu_automation_secret` = same value as `SUPABASE_AUTOMATION_SECRET` on Vercel
4. Supabase SQL Editor: run `supabase/live_agents.sql`.
5. Sign in, confirm your profile, select roles, then press **Run my agents now**.

## Check it works
- Dashboard -> AI workforce -> "Live agent feed" shows LIVE and tasks moving from queued -> running -> completed.
- Supabase -> Integrations -> Cron -> `madhu-agent-worker-every-minute` run history.
- Vercel function logs for `/api/agents/worker`.

## Limits to know
- Vercel functions run up to 60 s per call; the worker stops at 45 s and the next trigger continues.
- Supabase cron's minimum is 1 minute; the DB trigger covers the gap for new tasks.
- Resume writing is still a validated draft request (no document generation connector yet) and verification is URL checks only. Both are marked needs_review.
