-- MADHU CAREER AI: schedule the Supabase-native dispatcher every 15 minutes.
-- Prerequisites:
-- 1) Deploy Edge Function: supabase functions deploy madhu-automation
-- 2) Set Edge Function secrets MADHU_APP_URL and SUPABASE_AUTOMATION_SECRET
-- 3) Store project_url and service_role_key in Supabase Vault.
-- Never paste real credentials into this file or commit them to Git.

create extension if not exists pg_cron;
create extension if not exists pg_net;

DO $$
DECLARE
  missing text[] := ARRAY[]::text[];
BEGIN
  IF NOT EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name = 'project_url') THEN
    missing := array_append(missing, 'project_url');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name = 'service_role_key') THEN
    missing := array_append(missing, 'service_role_key');
  END IF;
  IF cardinality(missing) > 0 THEN
    RAISE EXCEPTION 'Supabase Vault is missing secret(s): %. Add them in Supabase Vault, then rerun this script.', array_to_string(missing, ', ');
  END IF;
END $$;

-- Remove the previous named schedule, if present, then create exactly one.
SELECT cron.unschedule(jobid)
FROM cron.job
WHERE jobname = 'madhu-career-ai-15-minute-discovery';

SELECT cron.schedule(
  'madhu-career-ai-15-minute-discovery',
  '*/15 * * * *',
  $$
    SELECT net.http_post(
      url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'project_url') || '/functions/v1/madhu-automation',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'service_role_key'),
        'apikey', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'service_role_key')
      ),
      body := '{"source":"supabase-cron"}'::jsonb
    );
  $$
);
