-- Read-only health checks for MADHU CAREER AI. Run in Supabase SQL Editor.
-- A missing row/table means that prerequisite has not been installed.

SELECT check_name, is_ready, details
FROM (
  SELECT 'user_automation_settings table' AS check_name,
         to_regclass('public.user_automation_settings') IS NOT NULL AS is_ready,
         coalesce(to_regclass('public.user_automation_settings')::text, 'missing') AS details
  UNION ALL
  SELECT 'candidate_profiles table', to_regclass('public.candidate_profiles') IS NOT NULL,
         coalesce(to_regclass('public.candidate_profiles')::text, 'missing')
  UNION ALL
  SELECT 'agent_registry table', to_regclass('public.agent_registry') IS NOT NULL,
         coalesce(to_regclass('public.agent_registry')::text, 'missing')
  UNION ALL
  SELECT 'agent_tasks table', to_regclass('public.agent_tasks') IS NOT NULL,
         coalesce(to_regclass('public.agent_tasks')::text, 'missing')
  UNION ALL
  SELECT 'agent_activity_events table', to_regclass('public.agent_activity_events') IS NOT NULL,
         coalesce(to_regclass('public.agent_activity_events')::text, 'missing')
  UNION ALL
  SELECT '15-minute Cron job', EXISTS (
           SELECT 1 FROM cron.job WHERE jobname = 'madhu-career-ai-15-minute-discovery'
             AND schedule = '*/15 * * * *'
         ), coalesce((SELECT schedule || ' | active=' || active::text FROM cron.job
                      WHERE jobname = 'madhu-career-ai-15-minute-discovery' LIMIT 1), 'not scheduled')
  UNION ALL
  SELECT 'Vault project_url', EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name = 'project_url'),
         CASE WHEN EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name = 'project_url') THEN 'present' ELSE 'missing' END
  UNION ALL
  SELECT 'Vault service_role_key', EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name = 'service_role_key'),
         CASE WHEN EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name = 'service_role_key') THEN 'present' ELSE 'missing' END
) checks
ORDER BY check_name;

-- Confirm that all 12 expected agent definitions exist.
SELECT count(*) AS registered_agents,
       count(*) = 12 AS all_12_registered
FROM public.agent_registry;

-- Recent Cron execution outcomes (empty until the schedule has run).
SELECT jobid, runid, status, return_message, start_time, end_time
FROM cron.job_run_details
WHERE jobid IN (SELECT jobid FROM cron.job WHERE jobname = 'madhu-career-ai-15-minute-discovery')
ORDER BY start_time DESC
LIMIT 10;
