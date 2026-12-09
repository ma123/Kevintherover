-- Review fixes, December 2026.
--
-- 1. public_trip_route(): the public route hid the first and last 150 m *walked*. Walked distance sums every
-- GPS step, so a robot parked at home piles up 150 m of jitter in a few minutes and
-- the points at home were published. Hide every point within 150 m, as the crow
-- flies, of the first and the last fix instead.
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
      and p.accuracy_m is not null
      and p.accuracy_m <= 25
  ),
  ends as (
    select
      (pg_catalog.array_agg(pts.lat order by pts.ts))[1] as start_lat,
      (pg_catalog.array_agg(pts.lon order by pts.ts))[1] as start_lon,
      (pg_catalog.array_agg(pts.lat order by pts.ts desc))[1] as end_lat,
      (pg_catalog.array_agg(pts.lon order by pts.ts desc))[1] as end_lon
    from pts
  )
  select pts.ts, pts.lat, pts.lon, pts.speed_mps, pts.link_live
  from pts, ends
  where private.meters_between(ends.start_lat, ends.start_lon, pts.lat, pts.lon) >= 150
    and private.meters_between(ends.end_lat, ends.end_lon, pts.lat, pts.lon) >= 150
  order by pts.ts
$$;

revoke all on function public.public_trip_route(uuid) from public, anon, authenticated, service_role;
grant execute on function public.public_trip_route(uuid) to anon, authenticated;

-- 2. robot_id stays out of public summaries for signed-in users too: any visitor can
-- mint an anonymous session, so "authenticated" is not "trusted". The public site
-- reads with the anon client; owners still see their own trips through
-- trips_select_owner.
drop policy trips_select_public on public.trips;
create policy trips_select_public
on public.trips
for select
to anon
using (is_public);

-- 3. The guessing game counts in the database instead of shipping every row to
-- the route handler on each page view.
create or replace function public.breakdown_guess_counts()
returns table (km numeric, count bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select g.km, pg_catalog.count(*)
  from public.breakdown_guesses as g
  group by g.km
$$;

comment on function public.breakdown_guess_counts() is
  'Guesses per 0.1 km for the route handler. Service role only, like the table.';

revoke all on function public.breakdown_guess_counts() from public, anon, authenticated;
grant execute on function public.breakdown_guess_counts() to service_role;
