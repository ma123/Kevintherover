-- Short video clips of motion seen by a phone in camera mode.
--
-- The phone picks a clip id when it sees motion and writes it with the event, then
-- uploads the clip (about 10 s) to storage at '<robot id>/<clip id>.mp4' once it is
-- recorded. The upload can come later or never (no internet, phone restarted), so the
-- web checks that the file exists before it offers to play it.

alter table public.camera_events add column clip_id uuid unique;

comment on column public.camera_events.clip_id is
  'The clip recorded for this event: storage camera-clips/<robot_id>/<clip_id>.mp4. Null when none was recorded.';

grant insert (clip_id) on table public.camera_events to authenticated;

-- Private: the web reads clips through short signed URLs. 8 MB is far above a 10 s
-- clip at 640 x 480 and refuses anything that is not one.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('camera-clips', 'camera-clips', false, 8388608, array['video/mp4'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- '<robot id>/<clip id>.mp4', both lower-case uuids. Anything else is refused, so a path
-- always names the robot it belongs to.
create or replace function public.camera_clip_robot(object_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when object_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.mp4$'
    then split_part(object_name, '/', 1)::uuid
  end;
$$;

comment on function public.camera_clip_robot(text) is
  'The robot a camera-clips object belongs to, or null when the name is not <robot uuid>/<clip uuid>.mp4.';

revoke all on function public.camera_clip_robot(text) from public;
grant execute on function public.camera_clip_robot(text) to authenticated, service_role;

-- objects.name, not name: inside the subquery a bare name is the robot's name.
-- The phone uploads clips for its own robot. Not tied to the mode: a clip recorded just
-- before a switch to robot mode still goes up.
create policy camera_clips_insert_device
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'camera-clips'
  and exists (
    select 1 from public.robots r
    where r.id = public.camera_clip_robot(objects.name)
      and r.device_user_id = (select auth.uid())
  )
);

-- The owner watches them; the phone sees its own, to clear old ones.
create policy camera_clips_select_participant
on storage.objects
for select
to authenticated
using (
  bucket_id = 'camera-clips'
  and exists (
    select 1 from public.robots r
    where r.id = public.camera_clip_robot(objects.name)
      and (r.owner_id = (select auth.uid()) or r.device_user_id = (select auth.uid()))
  )
);

-- The phone deletes its clips after a week so storage does not fill up.
create policy camera_clips_delete_device
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'camera-clips'
  and exists (
    select 1 from public.robots r
    where r.id = public.camera_clip_robot(objects.name)
      and r.device_user_id = (select auth.uid())
  )
);
