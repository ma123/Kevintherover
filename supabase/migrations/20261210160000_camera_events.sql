-- Motion seen by a phone in camera mode. One row per event; the phone already waits
-- 30 s between events, so a person walking past is one row. Per robot, so an owner
-- with many cameras sees each one's events.

create table public.camera_events (
  id bigint generated always as identity primary key,
  robot_id uuid not null references public.robots (id) on delete cascade,
  at timestamptz not null,
  -- Share of the picture that moved, 0..1.
  score real not null check (score >= 0 and score <= 1),
  created_at timestamptz not null default now(),
  -- A phone clock far off would sort events wrongly; refuse it instead.
  constraint camera_events_at_ok check (at > created_at - interval '7 days' and at < created_at + interval '1 hour')
);

comment on table public.camera_events is
  'Motion events from phones in camera mode. Inserted by the robot''s own phone, read by its owner.';

create index camera_events_robot_at on public.camera_events (robot_id, at desc);

alter table public.camera_events enable row level security;

revoke all on table public.camera_events from public, anon, authenticated;
grant select on table public.camera_events to authenticated;
grant insert (robot_id, at, score) on table public.camera_events to authenticated;
grant all on table public.camera_events to service_role;

-- The phone writes events for its own robot only.
create policy camera_events_insert_device
on public.camera_events
for insert
to authenticated
with check (
  exists (
    select 1 from public.robots r
    where r.id = robot_id and r.device_user_id = (select auth.uid())
  )
);

-- The owner (and the phone itself) read them.
create policy camera_events_select_participant
on public.camera_events
for select
to authenticated
using (
  exists (
    select 1 from public.robots r
    where r.id = robot_id
      and (r.owner_id = (select auth.uid()) or r.device_user_id = (select auth.uid()))
  )
);
