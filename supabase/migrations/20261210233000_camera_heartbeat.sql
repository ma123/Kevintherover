-- "Is my camera still working?" A phone in camera mode sends a heartbeat once a minute
-- with its battery and charger. Every two minutes a scheduled job (see
-- supabase/setup/camera_health_cron.sql) asks the web to e-mail owners who switched on
-- health alerts about cameras that went quiet, came back, or are off the charger.
-- claim_health_alerts decides and marks atomically, so each change is one e-mail.

alter table public.robots
  add column heartbeat_at timestamptz,
  add column battery smallint constraint robots_battery_range check (battery between 0 and 100),
  add column charging boolean,
  -- Off the charger since; null while charging or unknown.
  add column unplugged_since timestamptz,
  -- The offline e-mail went out at; cleared when the camera is heard from again.
  add column offline_alert_at timestamptz,
  -- The unplugged e-mail went out at; cleared when it is charging again.
  add column power_alert_at timestamptz;

comment on column public.robots.heartbeat_at is 'Last heartbeat from the phone in camera mode.';

grant select (heartbeat_at, battery, charging) on table public.robots to authenticated;

-- The phone's own heartbeat. Only its own robot, only these columns.
create or replace function public.camera_heartbeat(p_battery integer, p_charging boolean)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update public.robots
  set heartbeat_at = now(),
      battery = case when p_battery between 0 and 100 then p_battery end,
      charging = p_charging,
      unplugged_since = case
        when p_charging is distinct from false then null
        else coalesce(unplugged_since, now())
      end
  where device_user_id = (select auth.uid());
$$;

revoke all on function public.camera_heartbeat(integer, boolean) from public, anon;
grant execute on function public.camera_heartbeat(integer, boolean) to authenticated;

-- What to e-mail about now, marked so it is not sent twice:
--   offline:   no heartbeat for p_offline_seconds (once per outage)
--   online:    heard from again after an offline e-mail
--   unplugged: off the charger for p_unplugged_seconds (once until it charges again)
-- Back on the charger clears the mark without an e-mail. Each robot matches at most one
-- of the four in one call (they exclude each other), so no row is changed twice.
create or replace function public.claim_health_alerts(p_offline_seconds integer, p_unplugged_seconds integer)
returns table (robot_id uuid, kind text, name text, owner_id uuid, battery smallint, heartbeat_at timestamptz)
language sql
volatile
security definer
set search_path = ''
as $$
  with
  went_offline as (
    update public.robots r
    set offline_alert_at = now()
    where r.mode = 'camera'
      and r.health_alerts
      and r.owner_id is not null
      and r.heartbeat_at is not null
      and r.heartbeat_at < now() - make_interval(secs => p_offline_seconds)
      and r.offline_alert_at is null
    returning r.id, 'offline'::text as kind, r.name, r.owner_id, r.battery, r.heartbeat_at, true as wanted
  ),
  came_back as (
    update public.robots r
    set offline_alert_at = null
    where r.offline_alert_at is not null
      and r.heartbeat_at >= now() - make_interval(secs => p_offline_seconds)
    returning r.id, 'online'::text, r.name, r.owner_id, r.battery, r.heartbeat_at,
      (r.health_alerts and r.owner_id is not null and r.mode = 'camera')
  ),
  unplugged as (
    update public.robots r
    set power_alert_at = now()
    where r.mode = 'camera'
      and r.health_alerts
      and r.owner_id is not null
      and r.heartbeat_at >= now() - make_interval(secs => p_offline_seconds)
      and r.offline_alert_at is null
      and r.power_alert_at is null
      and r.charging = false
      and r.unplugged_since <= now() - make_interval(secs => p_unplugged_seconds)
    returning r.id, 'unplugged'::text, r.name, r.owner_id, r.battery, r.heartbeat_at, true
  ),
  replugged as (
    update public.robots r
    set power_alert_at = null
    where r.power_alert_at is not null
      and r.offline_alert_at is null
      and r.heartbeat_at >= now() - make_interval(secs => p_offline_seconds)
      and r.unplugged_since is null
    returning r.id
  )
  -- Every update above runs in full, read or not (that is how data-changing WITH works),
  -- so replugged clears its mark without being selected.
  select e.id, e.kind, e.name, e.owner_id, e.battery, e.heartbeat_at
  from (
    select * from went_offline
    union all select * from came_back
    union all select * from unplugged
  ) e
  where e.wanted;
$$;

-- An e-mail that failed: put the mark back so the next run tries again.
create or replace function public.release_health_alert(p_robot_id uuid, p_kind text)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update public.robots
  set offline_alert_at = case when p_kind = 'offline' then null else offline_alert_at end,
      power_alert_at = case when p_kind = 'unplugged' then null else power_alert_at end
  where id = p_robot_id;
$$;

revoke all on function public.claim_health_alerts(integer, integer) from public, anon, authenticated;
revoke all on function public.release_health_alert(uuid, text) from public, anon, authenticated;
grant execute on function public.claim_health_alerts(integer, integer) to service_role;
grant execute on function public.release_health_alert(uuid, text) to service_role;
