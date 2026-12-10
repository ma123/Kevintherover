-- Run once in the Supabase SQL editor, after the migration 20261210233000_camera_heartbeat
-- and after setting CAMERA_HEALTH_SECRET in Vercel. Not a migration: it needs the two
-- extensions and a secret that only exist in the hosted project.
--
-- 1. Database → Extensions: enable pg_cron and pg_net (or run the two lines below).
-- 2. Replace PASTE_THE_SAME_SECRET_AS_IN_VERCEL with CAMERA_HEALTH_SECRET (24+ characters,
--    e.g. from `openssl rand -hex 24`) and run this file.
--
-- Every two minutes Postgres calls the web, which e-mails owners about cameras that went
-- offline, came back, or are off the charger. To stop it: select cron.unschedule('camera-health');

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- The secret lives in Vault, not in the job's text.
select vault.create_secret('PASTE_THE_SAME_SECRET_AS_IN_VERCEL', 'camera_health_secret', 'Bearer secret for /api/camera-health');

select cron.schedule(
  'camera-health',
  '*/2 * * * *',
  $$
  select net.http_post(
    url := 'https://www.kevintherover.com/api/camera-health',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'camera_health_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
  $$
);
