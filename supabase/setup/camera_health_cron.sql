-- Run in the Supabase SQL editor, after the migration 20261210233000_camera_heartbeat
-- and after setting CAMERA_HEALTH_SECRET in Vercel. Not a migration: it needs the two
-- extensions and a secret that only exist in the hosted project.
--
-- 1. Database → Extensions: enable pg_cron and pg_net (or run the two lines below).
-- 2. Replace PASTE_THE_SAME_SECRET_AS_IN_VERCEL (once, in the block below) with
--    CAMERA_HEALTH_SECRET (24+ characters, e.g. from `openssl rand -hex 24`) and run this
--    file. Safe to run again: the secret and the job are replaced, not doubled. Left
--    unchanged, it stops with an error before touching the secret or the job.
--
-- Every two minutes Postgres calls the web, which e-mails owners about cameras that went
-- offline, came back, or are off the charger. To stop it: select cron.unschedule('camera-health');

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- The secret lives in Vault, not in the job's text. Created the first time, replaced on
-- later runs, so this file can be run again to change the secret.
do $$
declare
  existing uuid;
  value constant text := 'PASTE_THE_SAME_SECRET_AS_IN_VERCEL';
begin
  -- Not compared with the whole placeholder, so a find-and-replace of it cannot break this.
  if value like 'PASTE\_THE\_SAME%' or length(value) < 24 then
    raise exception 'Put CAMERA_HEALTH_SECRET (24+ characters) in place of the placeholder first.';
  end if;
  select id into existing from vault.secrets where name = 'camera_health_secret';
  if existing is null then
    perform vault.create_secret(value, 'camera_health_secret', 'Bearer secret for /api/camera-health');
  else
    perform vault.update_secret(existing, value, 'camera_health_secret', 'Bearer secret for /api/camera-health');
  end if;
end
$$;

-- One job of this name: an earlier one is removed first, so a second run replaces it.
select cron.unschedule(jobid) from cron.job where jobname = 'camera-health';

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
