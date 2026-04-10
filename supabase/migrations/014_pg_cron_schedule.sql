-- 014_pg_cron_schedule.sql
-- Schedule parse-job Edge Function to run every 5 minutes for unparsed jobs
--
-- PREREQUISITE: Set these in Supabase dashboard → Database → Configuration:
--   ALTER SYSTEM SET app.supabase_functions_url = 'https://your-project-ref.supabase.co/functions/v1';
--   ALTER SYSTEM SET app.service_role_key = 'your-service-role-key';

SELECT cron.schedule(
  'parse-unparsed-jobs',
  '*/5 * * * *',
  $$
  SELECT net.http_post(
    url := current_setting('app.supabase_functions_url') || '/parse-job',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || current_setting('app.service_role_key')
    ),
    body := (
      SELECT jsonb_build_object('job_id', id)
      FROM jobs
      WHERE description_parsed IS NULL
        AND description_raw IS NOT NULL
        AND is_active = true
      ORDER BY created_at ASC
      LIMIT 1
    )
  );
  $$
);
