-- Kevin the Rover: trips.
--
-- Every mission (an awake call with an operator) is a trip. The phone logs
-- one sample a second to a local file, works out the summary itself, and
-- uploads the finished trip when it has internet: record_trip() once, then
-- record_trip_points() in batches. Both are idempotent, so a retry after a
-- dropped connection is safe.
--
-- Who sees what:
--   - The robot's owner reads every trip and point of their robots, sets
--     is_public and note, and deletes trips.
--   - The robot's phone writes through the two functions only.
--   - Anyone (anon too) reads the summary of a public trip, without
--     robot_id, and its route through public_trip_route(). The route drops
--     the first and last 150 m, so the start point (often home) stays
--     private. Raw points of public trips are not readable through the
--     Data API, for the same reason.

create table public.trips (
  id uuid primary key,
  robot_id uuid not null references public.robots (id) on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz not null,
  distance_m double precision not null default 0,
  duration_s integer not null default 0,
  moving_s integer not null default 0,
  max_speed_mps double precision not null default 0,
  avg_speed_mps double precision not null default 0,
  min_motor_mv integer,
  link_drops integer not null default 0,
  is_public boolean not null default false,
  note text,
  created_at timestamptz not null default now(),
  constraint trips_time_order check (ended_at >= started_at),
  constraint trips_numbers_ok check (
    distance_m >= 0 and distance_m < 1000000
    and duration_s >= 0
    and moving_s >= 0 and moving_s <= duration_s
    and max_speed_mps >= 0 and max_speed_mps <= 50
    and avg_speed_mps >= 0 and avg_speed_mps <= 50
    and (min_motor_mv is null or min_motor_mv >= 0)
    and link_drops >= 0
  ),
  constraint trips_note_ok check (
    note is null
    or (char_length(note) <= 500 and note !~ '[[:cntrl:]]')
  )
);

comment on table public.trips is
  'One row per mission, uploaded by the phone when it ends. The id is made on the phone, so a repeated upload updates the same row. Owners set is_public and note.';

create index trips_robot_started_idx on public.trips (robot_id, started_at desc);
create index trips_public_idx on public.trips (started_at desc) where is_public;

create table public.trip_points (
  trip_id uuid not null references public.trips (id) on delete cascade,
  ts timestamptz not null,
  lat double precision,
  lon double precision,
  accuracy_m real,
  speed_mps real,
  cmd_l smallint not null default 0,
  cmd_r smallint not null default 0,
  motor_mv integer,
  phone_battery_pct smallint,
  phone_temp_c real,
  rtt_ms integer,
  loss_pct real,
  -- Whether an operator call was live at this second. Mission control marks
  -- the places where it went from true to false.
  link_live boolean not null default true,
  -- One sample a second, so (trip_id, ts) is unique. The primary key is the
  -- index for reading a trip in order, and it makes repeated batches no-ops.
  primary key (trip_id, ts),
  constraint trip_points_position_ok check (
    (lat is null and lon is null)
    or (lat between -90 and 90 and lon between -180 and 180)
  ),
  constraint trip_points_drive_ok check (cmd_l between -100 and 100 and cmd_r between -100 and 100)
);

comment on table public.trip_points is
  'One sample a second of a trip. Written only by record_trip_points(). Read by the owner; the public gets public_trip_route() instead.';

alter table public.trips enable row level security;
alter table public.trip_points enable row level security;

revoke all on table public.trips from public, anon, authenticated;
revoke all on table public.trip_points from public, anon, authenticated;

-- Public summaries leave robot_id out. Select lists must name columns.
grant select (
  id,
  started_at,
  ended_at,
  distance_m,
  duration_s,
  moving_s,
  max_speed_mps,
  avg_speed_mps,
  min_motor_mv,
  link_drops,
  is_public,
  note,
  created_at
) on table public.trips to anon;
grant select on table public.trips to authenticated;
grant update (is_public, note) on table public.trips to authenticated;
grant delete on table public.trips to authenticated;
grant select on table public.trip_points to authenticated;
grant all on table public.trips to service_role;
grant all on table public.trip_points to service_role;

create policy trips_select_public
on public.trips
for select
to anon, authenticated
using (is_public);

create policy trips_select_owner
on public.trips
for select
to authenticated
using (
  exists (
    select 1
    from public.robots as r
    where r.id = trips.robot_id
      and r.owner_id = (select auth.uid())
  )
);

create policy trips_update_owner
on public.trips
for update
to authenticated
using (
  exists (
    select 1
    from public.robots as r
    where r.id = trips.robot_id
      and r.owner_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1
    from public.robots as r
    where r.id = trips.robot_id
      and r.owner_id = (select auth.uid())
  )
);

create policy trips_delete_owner
on public.trips
for delete
to authenticated
using (
  exists (
    select 1
    from public.robots as r
    where r.id = trips.robot_id
      and r.owner_id = (select auth.uid())
  )
);

create policy trip_points_select_owner
on public.trip_points
for select
to authenticated
using (
  exists (
    select 1
    from public.trips as t
    join public.robots as r on r.id = t.robot_id
    where t.id = trip_points.trip_id
      and r.owner_id = (select auth.uid())
  )
);

-- No insert policies. Phones write through the functions below.

-- The paired robot whose phone is calling, or an error.
create or replace function private.calling_robot()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_robot uuid;
begin
  if auth.uid() is null then
    raise exception 'not authenticated'
      using errcode = '28000';
  end if;
  select r.id
    into v_robot
  from public.robots as r
  where r.device_user_id = auth.uid()
    and r.owner_id is not null;
  if v_robot is null then
    raise exception 'only a paired robot can record trips'
      using errcode = '42501';
  end if;
  return v_robot;
end;
$$;

revoke all on function private.calling_robot() from public;

create or replace function public.record_trip(p_trip jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_robot uuid := private.calling_robot();
  v_id uuid;
begin
  if p_trip is null or pg_catalog.jsonb_typeof(p_trip) <> 'object' then
    raise exception 'trip must be an object'
      using errcode = '22023';
  end if;

  insert into public.trips as t (
    id,
    robot_id,
    started_at,
    ended_at,
    distance_m,
    duration_s,
    moving_s,
    max_speed_mps,
    avg_speed_mps,
    min_motor_mv,
    link_drops
  ) values (
    (p_trip ->> 'id')::uuid,
    v_robot,
    (p_trip ->> 'started_at')::timestamptz,
    (p_trip ->> 'ended_at')::timestamptz,
    coalesce((p_trip ->> 'distance_m')::double precision, 0),
    coalesce((p_trip ->> 'duration_s')::integer, 0),
    coalesce((p_trip ->> 'moving_s')::integer, 0),
    coalesce((p_trip ->> 'max_speed_mps')::double precision, 0),
    coalesce((p_trip ->> 'avg_speed_mps')::double precision, 0),
    (p_trip ->> 'min_motor_mv')::integer,
    coalesce((p_trip ->> 'link_drops')::integer, 0)
  )
  on conflict (id) do update
    set ended_at = excluded.ended_at,
        distance_m = excluded.distance_m,
        duration_s = excluded.duration_s,
        moving_s = excluded.moving_s,
        max_speed_mps = excluded.max_speed_mps,
        avg_speed_mps = excluded.avg_speed_mps,
        min_motor_mv = excluded.min_motor_mv,
        link_drops = excluded.link_drops
    -- Another robot's trip with the same id stays untouched.
    where t.robot_id = excluded.robot_id
  returning t.id into v_id;

  if v_id is null then
    raise exception 'trip belongs to another robot'
      using errcode = '42501';
  end if;
  return v_id;
end;
$$;

comment on function public.record_trip(jsonb) is
  'Called by the phone. Inserts or updates the summary of a trip of the calling robot. is_public and note are never touched here.';

create or replace function public.record_trip_points(p_trip_id uuid, p_points jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_robot uuid := private.calling_robot();
  v_count integer;
begin
  if not exists (
    select 1
    from public.trips as t
    where t.id = p_trip_id
      and t.robot_id = v_robot
  ) then
    raise exception 'unknown trip'
      using errcode = '42501';
  end if;

  if p_points is null or pg_catalog.jsonb_typeof(p_points) <> 'array' then
    raise exception 'points must be an array'
      using errcode = '22023';
  end if;
  if pg_catalog.jsonb_array_length(p_points) > 1000 then
    raise exception 'at most 1000 points per call'
      using errcode = '22023';
  end if;

  -- A bad sample is skipped, not fatal: one GPS glitch must not hold the
  -- rest of the trip back forever.
  insert into public.trip_points (
    trip_id,
    ts,
    lat,
    lon,
    accuracy_m,
    speed_mps,
    cmd_l,
    cmd_r,
    motor_mv,
    phone_battery_pct,
    phone_temp_c,
    rtt_ms,
    loss_pct,
    link_live
  )
  select
    p_trip_id,
    x.ts,
    case when x.lat between -90 and 90 and x.lon between -180 and 180 then x.lat end,
    case when x.lat between -90 and 90 and x.lon between -180 and 180 then x.lon end,
    x.accuracy_m,
    x.speed_mps,
    greatest(-100, least(100, coalesce(x.cmd_l, 0))),
    greatest(-100, least(100, coalesce(x.cmd_r, 0))),
    x.motor_mv,
    x.phone_battery_pct,
    x.phone_temp_c,
    x.rtt_ms,
    x.loss_pct,
    coalesce(x.link_live, true)
  from pg_catalog.jsonb_to_recordset(p_points) as x (
    ts timestamptz,
    lat double precision,
    lon double precision,
    accuracy_m real,
    speed_mps real,
    cmd_l smallint,
    cmd_r smallint,
    motor_mv integer,
    phone_battery_pct smallint,
    phone_temp_c real,
    rtt_ms integer,
    loss_pct real,
    link_live boolean
  )
  where x.ts is not null
  on conflict (trip_id, ts) do nothing;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

comment on function public.record_trip_points(uuid, jsonb) is
  'Called by the phone. Adds up to 1000 samples to its own trip. Samples already stored (same ts) are skipped, so a retried batch is harmless.';

-- Great-circle distance in metres.
create or replace function private.meters_between(
  lat1 double precision,
  lon1 double precision,
  lat2 double precision,
  lon2 double precision
)
returns double precision
language sql
immutable
security invoker
set search_path = ''
as $$
  select 2 * 6371000 * pg_catalog.asin(pg_catalog.sqrt(
    pg_catalog.power(pg_catalog.sin(pg_catalog.radians(lat2 - lat1) / 2), 2)
    + pg_catalog.cos(pg_catalog.radians(lat1)) * pg_catalog.cos(pg_catalog.radians(lat2))
      * pg_catalog.power(pg_catalog.sin(pg_catalog.radians(lon2 - lon1) / 2), 2)
  ))
$$;

revoke all on function private.meters_between(double precision, double precision, double precision, double precision) from public;

create or replace function public.public_trip_route(p_trip_id uuid)
returns table (ts timestamptz, lat double precision, lon double precision, speed_mps real, link_live boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with pts as (
    select p.ts, p.lat, p.lon, p.speed_mps, p.link_live
    from public.trip_points as p
    join public.trips as t on t.id = p.trip_id
    where p.trip_id = p_trip_id
      and t.is_public
      and p.lat is not null
      and coalesce(p.accuracy_m, 0) <= 25
  ),
  steps as (
    select
      pts.*,
      coalesce(
        private.meters_between(
          pg_catalog.lag(pts.lat) over w,
          pg_catalog.lag(pts.lon) over w,
          pts.lat,
          pts.lon
        ),
        0
      ) as step
    from pts
    window w as (order by pts.ts)
  ),
  along as (
    select steps.*, sum(steps.step) over (order by steps.ts) as walked
    from steps
  ),
  total as (
    select coalesce(max(along.walked), 0) as length from along
  )
  select along.ts, along.lat, along.lon, along.speed_mps, along.link_live
  from along, total
  where along.walked >= 150
    and along.walked <= total.length - 150
  order by along.ts
$$;

comment on function public.public_trip_route(uuid) is
  'Route of a public trip without its first and last 150 m, and without points less accurate than 25 m. Empty for a private trip.';

revoke all on function public.record_trip(jsonb) from public, anon, authenticated, service_role;
revoke all on function public.record_trip_points(uuid, jsonb) from public, anon, authenticated, service_role;
revoke all on function public.public_trip_route(uuid) from public, anon, authenticated, service_role;
grant execute on function public.record_trip(jsonb) to authenticated;
grant execute on function public.record_trip_points(uuid, jsonb) to authenticated;
grant execute on function public.public_trip_route(uuid) to anon, authenticated;
