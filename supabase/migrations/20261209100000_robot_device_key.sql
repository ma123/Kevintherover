-- A robot keeps its identity when its phone loses the anonymous session.
--
-- The phone is a robot through its anonymous auth user (robots.device_user_id).
-- When a refresh token is refused (a refresh whose answer was lost on a weak
-- link, a session expired by the project's settings), supabase-kt clears the
-- session and the phone signs in again as a new user. register_device() then
-- made a second, unpaired robot, and the paired one never came online again.
--
-- Now the phone also sends a random key it keeps outside its session. The
-- hash of that key is stored on the robot. A new user with a known key takes
-- over that robot: same id, owner, name, and trips.
--
-- Deleting a robot still deletes its key hash with it, so the phone's next
-- call makes a new, unpaired robot, as before.

alter table public.robots
  add column device_key_hash text unique
    constraint robots_device_key_hash_shape check (device_key_hash ~ '^[0-9a-f]{64}$');

comment on column public.robots.device_key_hash is
  'sha256 (hex) of the key the phone keeps beside its session. Lets a phone that lost its session take its robot back. No client can select it; only register_device() reads it.';

-- The one-argument version would make a call with p_name alone ambiguous.
drop function public.register_device(text);

create function public.register_device(
  p_name text default null,
  p_device_key text default null
)
returns table (robot_id uuid, pair_code text, paired boolean)
language plpgsql
security definer
set search_path = ''
as $$
-- pair_code is both an OUT column and a table column. SQL statements mean
-- the table column. Assignments below mean the OUT value.
#variable_conflict use_column
declare
  v_uid uuid := auth.uid();
  v_robot public.robots;
  v_name text;
  v_code text;
  v_round integer;
  v_code_round integer;
  v_key_hash text;
  v_claimed uuid;
begin
  if v_uid is null then
    raise exception 'not authenticated'
      using errcode = '28000';
  end if;

  -- Stored only on the first call, so an operator rename survives the
  -- phone's next poll. Invalid names are ignored once the row exists.
  v_name := nullif(pg_catalog.btrim(p_name), '');

  -- The phone's own key: 64 hex characters it made once and keeps beside, not
  -- inside, its session. Only the hash is stored. A key that is not that shape
  -- is ignored, the way an older app that sends none is.
  if p_device_key ~ '^[0-9a-f]{64}$' then
    v_key_hash := pg_catalog.encode(
      pg_catalog.sha256(pg_catalog.convert_to(p_device_key, 'UTF8')),
      'hex'
    );

    if not exists (
      select 1 from public.robots where device_user_id = v_uid
    ) then
      -- A phone that lost its session signs in as a new anonymous user. The
      -- key says which robot it is, so the robot moves to the new user with
      -- its owner, name, and trips, instead of a second robot being made.
      update public.robots
        set device_user_id = v_uid,
            last_seen_at = pg_catalog.now()
        where device_key_hash = v_key_hash
        returning id into v_claimed;
    end if;

    -- A robot registered before keys existed learns its key on the next call.
    -- Skipped if another robot already holds that key.
    update public.robots as r
      set device_key_hash = v_key_hash
      where r.device_user_id = v_uid
        and r.device_key_hash is null
        and not exists (
          select 1 from public.robots as other
          where other.device_key_hash = v_key_hash
        );
  end if;

  for v_round in 1..5 loop
    select *
      into v_robot
    from public.robots
    where device_user_id = v_uid
    for update;

    if found then
      if v_robot.owner_id is not null then
        -- A paired robot has no code. Clear any leftover so a code that
        -- survived a partial claim cannot be tried again.
        update public.robots
          set last_seen_at = pg_catalog.now(),
              pair_code = null,
              pair_code_expires_at = null
          where id = v_robot.id;

        robot_id := v_robot.id;
        pair_code := null;
        paired := true;
        return next;
        return;
      end if;

      if v_robot.pair_code is not null
         and v_robot.pair_code_expires_at is not null
         and v_robot.pair_code_expires_at > pg_catalog.now()
      then
        update public.robots
          set last_seen_at = pg_catalog.now()
          where id = v_robot.id;

        robot_id := v_robot.id;
        pair_code := v_robot.pair_code;
        paired := false;
        return next;
        return;
      end if;

      for v_code_round in 1..8 loop
        v_code := private.generate_pair_code();
        begin
          update public.robots
            set pair_code = v_code,
                pair_code_expires_at = pg_catalog.now() + interval '15 minutes',
                last_seen_at = pg_catalog.now()
            where id = v_robot.id
            returning * into v_robot;

          robot_id := v_robot.id;
          pair_code := v_robot.pair_code;
          paired := false;
          return next;
          return;
        exception
          when unique_violation then
            null;
        end;
      end loop;

      raise exception 'could not register device'
        using errcode = '55000';
    end if;

    if v_name is not null and (
      pg_catalog.char_length(v_name) > 64
      or v_name ~ '[[:cntrl:]]'
    ) then
      raise exception 'robot name must be 1-64 characters without control characters'
        using errcode = '22023';
    end if;

    for v_code_round in 1..8 loop
      v_code := private.generate_pair_code();
      begin
        insert into public.robots (
          device_user_id,
          device_key_hash,
          name,
          pair_code,
          pair_code_expires_at,
          last_seen_at
        ) values (
          v_uid,
          v_key_hash,
          coalesce(v_name, 'Kevin'),
          v_code,
          pg_catalog.now() + interval '15 minutes',
          pg_catalog.now()
        )
        returning * into v_robot;

        robot_id := v_robot.id;
        pair_code := v_robot.pair_code;
        paired := false;
        return next;
        return;
      exception
        when unique_violation then
          -- Lost a race with another register for this same phone, or the
          -- generated code collided. If the phone's row exists now, reload it.
          if exists (
            select 1
            from public.robots
            where device_user_id = v_uid
          ) then
            exit;
          end if;
      end;
    end loop;
  end loop;

  raise exception 'could not register device'
    using errcode = '55000';
end;
$$;

comment on function public.register_device(text, text) is
  'Idempotent per auth.uid(). Returns (robot_id, pair_code, paired). Pair codes last 15 minutes and are regenerated after expiry. The name argument is written only when the row is created. p_device_key (64 lowercase hex characters) moves the robot holding that key to a new anonymous user of the same phone.';

revoke all on function public.register_device(text, text) from public, anon, authenticated, service_role;
grant execute on function public.register_device(text, text) to authenticated;
