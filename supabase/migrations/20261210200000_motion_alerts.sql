-- E-mail alerts when a camera sees motion.
--
-- The owner switches them on per camera (off by default). After writing a motion event
-- the phone asks the web to alert; the web sends at most one e-mail per camera every
-- few minutes, using claim_motion_alert to decide atomically, so two calls at once
-- cannot both send.

alter table public.robots add column motion_alerts boolean not null default false;
-- When the last alert went out. Only the web (service role) reads or writes it.
alter table public.robots add column motion_alert_at timestamptz;

comment on column public.robots.motion_alerts is
  'The owner wants an e-mail when this camera sees motion.';
comment on column public.robots.motion_alert_at is
  'When the last motion alert was sent. Written by claim_motion_alert only.';

grant select (motion_alerts) on table public.robots to authenticated;
-- robots_update_owner already limits updates to the owner.
grant update (motion_alerts) on table public.robots to authenticated;

-- True when an alert for this robot may go out now, and marks it sent. False when
-- alerts are off, the robot has no owner, or one went out less than p_gap_seconds ago.
create or replace function public.claim_motion_alert(p_robot_id uuid, p_gap_seconds integer)
returns boolean
language sql
volatile
security definer
set search_path = ''
as $$
  with claimed as (
    update public.robots r
    set motion_alert_at = now()
    where r.id = p_robot_id
      and r.motion_alerts
      and r.owner_id is not null
      and (
        r.motion_alert_at is null
        or r.motion_alert_at <= now() - make_interval(secs => greatest(p_gap_seconds, 0))
      )
    returning 1
  )
  select exists (select 1 from claimed);
$$;

-- An e-mail that failed to send frees the slot again.
create or replace function public.release_motion_alert(p_robot_id uuid)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update public.robots set motion_alert_at = null where id = p_robot_id;
$$;

revoke all on function public.claim_motion_alert(uuid, integer) from public, anon, authenticated;
revoke all on function public.release_motion_alert(uuid) from public, anon, authenticated;
grant execute on function public.claim_motion_alert(uuid, integer) to service_role;
grant execute on function public.release_motion_alert(uuid) to service_role;
