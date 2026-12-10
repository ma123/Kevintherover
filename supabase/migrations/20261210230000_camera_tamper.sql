-- A camera covered or moved. The phone writes these as camera events of their own kind
-- (with a clip, like motion), and the owner can be e-mailed about them through a
-- separate switch, health_alerts, which a later step also uses for "camera offline".

alter table public.camera_events
  add column kind text not null default 'motion'
  constraint camera_events_kind check (kind in ('motion', 'covered', 'moved'));

comment on column public.camera_events.kind is
  'motion: something moved in the picture. covered: the picture went dark and flat. moved: the phone was tilted or turned.';

grant insert (kind) on table public.camera_events to authenticated;

alter table public.robots add column health_alerts boolean not null default false;
-- When the last covered/moved alert went out. Only the web (service role) uses it.
alter table public.robots add column tamper_alert_at timestamptz;

comment on column public.robots.health_alerts is
  'The owner wants an e-mail when this camera is covered or moved (and, later, goes offline).';

grant select (health_alerts) on table public.robots to authenticated;
-- robots_update_owner already limits updates to the owner.
grant update (health_alerts) on table public.robots to authenticated;

-- Like claim_motion_alert, for covered/moved, with its own switch and its own gap, so a
-- burst of motion does not hold back "your camera was covered".
create or replace function public.claim_tamper_alert(p_robot_id uuid, p_gap_seconds integer)
returns boolean
language sql
volatile
security definer
set search_path = ''
as $$
  with claimed as (
    update public.robots r
    set tamper_alert_at = now()
    where r.id = p_robot_id
      and r.health_alerts
      and r.owner_id is not null
      and (
        r.tamper_alert_at is null
        or r.tamper_alert_at <= now() - make_interval(secs => greatest(p_gap_seconds, 0))
      )
    returning 1
  )
  select exists (select 1 from claimed);
$$;

create or replace function public.release_tamper_alert(p_robot_id uuid)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update public.robots set tamper_alert_at = null where id = p_robot_id;
$$;

revoke all on function public.claim_tamper_alert(uuid, integer) from public, anon, authenticated;
revoke all on function public.release_tamper_alert(uuid) from public, anon, authenticated;
grant execute on function public.claim_tamper_alert(uuid, integer) to service_role;
grant execute on function public.release_tamper_alert(uuid) to service_role;
