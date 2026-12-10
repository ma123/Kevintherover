-- Two modes for one phone: robot (drive, motor board, trips) and camera (a security
-- camera that stays awake, no driving). The owner switches it in mission control; the
-- phone reads it on every registration poll and gets a broadcast for an instant switch.

alter table public.robots
  add column mode text not null default 'robot',
  add constraint robots_mode_ok check (mode in ('robot', 'camera'));

comment on column public.robots.mode is
  'robot: drive, motor board, trips. camera: no driving, camera stays awake. Set by the owner; the phone only reads it.';

-- The owner and the phone can read it (robots_select_participant). Only the owner
-- writes it (robots_update_owner); the phone has no update rights on its own row.
grant select (mode) on table public.robots to authenticated;
grant update (mode) on table public.robots to authenticated;
