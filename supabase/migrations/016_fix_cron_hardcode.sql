-- 016_fix_cron_hardcode.sql
-- Fix cron job: hardcode URL and key instead of using GUC parameters
-- (Supabase hosted does not allow custom app.* settings)

-- Drop the existing cron job that relies on current_setting()
SELECT cron.unschedule('parse-unparsed-jobs');

-- Re-create with hardcoded values
SELECT cron.schedule(
  'parse-unparsed-jobs',
  '*/5 * * * *',
  $$
  SELECT net.http_post(
    url := 'https://fswdaewdrwwasapkvnuj.supabase.co/functions/v1/parse-job',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZzd2RhZXdkcnd3YXNhcGt2bnVqIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NTI1MTUyMCwiZXhwIjoyMDkwODI3NTIwfQ.zxjS15zKny1_FEW2w-6j0Mz73wjWmSMlGv-4kVYbSLg'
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
