-- Behavioral checks for the phase 1 migration. Runs as a superuser against
-- the harness. Every failure raises, so `psql -v ON_ERROR_STOP=1` exits
-- non-zero.

insert into auth.users (id, email, is_anonymous) values
  ('11111111-1111-4111-8111-111111111111', null, true),
  ('55555555-5555-4555-8555-555555555555', null, true),
  ('66666666-6666-4666-8666-666666666666', null, true),
  ('22222222-2222-4222-8222-222222222222', 'operator@example.com', false),
  ('33333333-3333-4333-8333-333333333333', 'other@example.com', false),
  ('44444444-4444-4444-8444-444444444444', 'stranger@example.com', false);

-- Privileges ----------------------------------------------------------------

do $$
begin
  if has_table_privilege('anon', 'public.robots', 'select')
     or has_table_privilege('anon', 'public.robots', 'insert')
     or has_table_privilege('anon', 'public.waitlist', 'select')
     or has_table_privilege('anon', 'public.waitlist', 'insert')
     or has_table_privilege('authenticated', 'public.robots', 'insert')
     or has_table_privilege('authenticated', 'public.waitlist', 'select')
     or has_table_privilege('authenticated', 'public.waitlist', 'insert')
  then
    raise exception 'anon or authenticated has a grant it should not';
  end if;

  if not has_column_privilege('authenticated', 'public.robots', 'id', 'select')
     or not has_column_privilege('authenticated', 'public.robots', 'name', 'select')
     or not has_column_privilege('authenticated', 'public.robots', 'pair_code', 'select')
     or not has_table_privilege('authenticated', 'public.robots', 'delete')
     or not has_column_privilege('authenticated', 'public.robots', 'name', 'update')
     or has_column_privilege('authenticated', 'public.robots', 'owner_id', 'update')
     or has_column_privilege('authenticated', 'public.robots', 'pair_code', 'update')
     or has_column_privilege('authenticated', 'public.robots', 'last_seen_at', 'update')
     or has_column_privilege('authenticated', 'public.robots', 'device_user_id', 'update')
  then
    raise exception 'robots column privileges are wrong';
  end if;

  if not has_function_privilege('authenticated', 'public.register_device(text, text)', 'execute')
     or not has_function_privilege('authenticated', 'public.claim_robot(text)', 'execute')
     or has_function_privilege('anon', 'public.register_device(text, text)', 'execute')
     or has_function_privilege('anon', 'public.claim_robot(text)', 'execute')
     or has_function_privilege('service_role', 'public.register_device(text, text)', 'execute')
     or has_function_privilege('authenticated', 'private.generate_pair_code()', 'execute')
     or not has_function_privilege('authenticated', 'private.robot_id_from_realtime_topic()', 'execute')
     or not has_schema_privilege('authenticated', 'private', 'usage')
     or has_schema_privilege('anon', 'private', 'usage')
  then
    raise exception 'function privileges are wrong';
  end if;

  if (
    select c.relreplident
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname = 'robots'
  ) is distinct from 'f' then
    raise exception 'robots replica identity should be FULL';
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'robots'
  ) then
    raise exception 'robots was not added to supabase_realtime';
  end if;

  if (
    select n.nspname
    from pg_extension e
    join pg_namespace n on n.oid = e.extnamespace
    where e.extname = 'citext'
  ) is distinct from 'extensions' then
    raise exception 'citext should live in the extensions schema';
  end if;
end
$$;

-- register_device -----------------------------------------------------------

do $$
declare
  first_row record;
  second_row record;
  stored_name text;
  stored_expiry timestamptz;
  seen timestamptz;
begin
  perform set_config(
    'request.jwt.claim.sub',
    '11111111-1111-4111-8111-111111111111',
    true
  );
  perform set_config('request.jwt.claims', '{"is_anonymous": true}', true);
  set local role authenticated;

  select * into first_row from public.register_device('  Scout  ');

  if first_row.robot_id is null or first_row.paired then
    raise exception 'first register should create an unpaired robot';
  end if;

  if first_row.pair_code !~ '^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$' then
    raise exception 'pair code % is outside the alphabet', first_row.pair_code;
  end if;

  select * into second_row from public.register_device('Someone else');

  if second_row.robot_id is distinct from first_row.robot_id
     or second_row.pair_code is distinct from first_row.pair_code
     or second_row.paired
  then
    raise exception 'register_device is not idempotent while the code is valid';
  end if;

  reset role;

  select name, pair_code_expires_at, last_seen_at
    into stored_name, stored_expiry, seen
  from public.robots
  where id = first_row.robot_id;

  if stored_name is distinct from 'Scout' then
    raise exception 'name should be trimmed on create, got %', stored_name;
  end if;

  if stored_expiry - now() < interval '14 minutes'
     or stored_expiry - now() > interval '16 minutes'
  then
    raise exception 'pair code expiry is not about 15 minutes: %', stored_expiry;
  end if;

  update public.robots
    set last_seen_at = now() - interval '1 day'
    where id = first_row.robot_id;

  perform set_config(
    'request.jwt.claim.sub',
    '11111111-1111-4111-8111-111111111111',
    true
  );
  set local role authenticated;
  perform 1 from public.register_device('Scout');
  reset role;

  select last_seen_at into seen from public.robots where id = first_row.robot_id;
  if seen < now() - interval '1 minute' then
    raise exception 'register_device did not refresh last_seen_at';
  end if;

  -- A still-valid code keeps its expiry across polls.
  if (
    select pair_code_expires_at from public.robots where id = first_row.robot_id
  ) is distinct from stored_expiry then
    raise exception 'polling should not extend a live pair code';
  end if;
end
$$;

do $$
declare
  created record;
begin
  perform set_config(
    'request.jwt.claim.sub',
    '55555555-5555-4555-8555-555555555555',
    true
  );
  perform set_config('request.jwt.claims', '{"is_anonymous": true}', true);
  set local role authenticated;
  select * into created from public.register_device(null);
  reset role;

  if created.paired or (
    select name from public.robots where id = created.robot_id
  ) is distinct from 'Kevin' then
    raise exception 'a blank name should default to Kevin';
  end if;
end
$$;

do $$
begin
  perform set_config(
    'request.jwt.claim.sub',
    '66666666-6666-4666-8666-666666666666',
    true
  );
  perform set_config('request.jwt.claims', '{"is_anonymous": true}', true);
  set local role authenticated;
  begin
    perform 1 from public.register_device(repeat('a', 65));
    raise exception 'over-long name was accepted';
  exception
    when invalid_parameter_value then
      if sqlerrm not like '%1-64%' then
        raise exception 'unexpected name error: %', sqlerrm;
      end if;
  end;
  reset role;

  if exists (
    select 1 from public.robots
    where device_user_id = '66666666-6666-4666-8666-666666666666'
  ) then
    raise exception 'failed register must not leave a row';
  end if;
end
$$;

do $$
begin
  perform set_config('request.jwt.claim.sub', '', true);
  set local role authenticated;
  begin
    perform 1 from public.register_device('Kevin');
    raise exception 'unauthenticated register was accepted';
  exception
    when invalid_authorization_specification then
      null;
  end;
end
$$;

do $$
begin
  set local role anon;
  begin
    perform 1 from public.register_device('Kevin');
    raise exception 'anon was able to call register_device';
  exception
    when insufficient_privilege then
      null;
  end;
end
$$;

-- claim_robot ---------------------------------------------------------------

do $$
declare
  device_row record;
  claimed uuid;
  robot_owner uuid;
  robot_code text;
begin
  select id, pair_code
    into device_row
  from public.robots
  where device_user_id = '11111111-1111-4111-8111-111111111111';

  -- Anonymous phone, even with a forged non-anonymous claim, cannot claim.
  perform set_config(
    'request.jwt.claim.sub',
    '11111111-1111-4111-8111-111111111111',
    true
  );
  perform set_config('request.jwt.claims', '{"is_anonymous": false}', true);
  set local role authenticated;
  begin
    perform public.claim_robot(device_row.pair_code);
    raise exception 'anonymous user claimed a robot';
  exception
    when insufficient_privilege then
      if sqlerrm not like '%anonymous%' then
        raise exception 'unexpected anonymous claim error: %', sqlerrm;
      end if;
  end;
  reset role;

  -- A permanent user whose JWT says anonymous is rejected too.
  perform set_config(
    'request.jwt.claim.sub',
    '22222222-2222-4222-8222-222222222222',
    true
  );
  perform set_config('request.jwt.claims', '{"is_anonymous": true}', true);
  set local role authenticated;
  begin
    perform public.claim_robot(lower(device_row.pair_code));
    raise exception 'JWT anonymous claim was ignored';
  exception
    when insufficient_privilege then
      if sqlerrm not like '%anonymous%' then
        raise exception 'unexpected jwt claim error: %', sqlerrm;
      end if;
  end;
  reset role;

  perform set_config(
    'request.jwt.claim.sub',
    '22222222-2222-4222-8222-222222222222',
    true
  );
  perform set_config('request.jwt.claims', '{"is_anonymous": false}', true);
  set local role authenticated;

  begin
    perform public.claim_robot('IIIIII');
    raise exception 'alphabet-invalid code was accepted';
  exception
    when invalid_parameter_value then
      if sqlerrm not like '%invalid pairing code%' then
        raise exception 'unexpected invalid-code error: %', sqlerrm;
      end if;
  end;

  begin
    perform public.claim_robot('ABCDEF');
    raise exception 'unknown code was accepted';
  exception
    when invalid_parameter_value then
      if sqlerrm not like '%invalid pairing code%' then
        raise exception 'unexpected unknown-code error: %', sqlerrm;
      end if;
  end;

  select public.claim_robot('  ' || lower(device_row.pair_code) || '  ')
    into claimed;

  if claimed is distinct from device_row.id then
    raise exception 'claim returned the wrong robot';
  end if;

  begin
    perform public.claim_robot(device_row.pair_code);
    raise exception 'cleared code was accepted twice';
  exception
    when invalid_parameter_value then
      if sqlerrm not like '%invalid pairing code%' then
        raise exception 'unexpected second-claim error: %', sqlerrm;
      end if;
  end;

  reset role;

  select owner_id, pair_code
    into robot_owner, robot_code
  from public.robots
  where id = device_row.id;

  if robot_owner is distinct from '22222222-2222-4222-8222-222222222222'
     or robot_code is not null
  then
    raise exception 'claim did not set the owner and clear the code';
  end if;
end
$$;

do $$
declare
  created record;
begin
  -- Fresh unpaired robot with an already-expired code.
  perform set_config(
    'request.jwt.claim.sub',
    '55555555-5555-4555-8555-555555555555',
    true
  );
  perform set_config('request.jwt.claims', '{"is_anonymous": true}', true);
  set local role authenticated;
  select * into created from public.register_device('Kevin');
  reset role;

  update public.robots
    set pair_code_expires_at = now() - interval '1 second'
    where id = created.robot_id;

  perform set_config(
    'request.jwt.claim.sub',
    '33333333-3333-4333-8333-333333333333',
    true
  );
  perform set_config('request.jwt.claims', '{"is_anonymous": false}', true);
  set local role authenticated;
  begin
    perform public.claim_robot(created.pair_code);
    raise exception 'expired code was accepted';
  exception
    when invalid_parameter_value then
      if sqlerrm not like '%expired%' then
        raise exception 'unexpected expiry error: %', sqlerrm;
      end if;
  end;
  reset role;

  -- The phone's next poll replaces the expired code, and that one claims.
  perform set_config(
    'request.jwt.claim.sub',
    '55555555-5555-4555-8555-555555555555',
    true
  );
  perform set_config('request.jwt.claims', '{"is_anonymous": true}', true);
  set local role authenticated;
  select * into created from public.register_device('Kevin');
  if created.paired or created.pair_code is null then
    raise exception 'expired code was not regenerated';
  end if;
  reset role;

  perform set_config(
    'request.jwt.claim.sub',
    '33333333-3333-4333-8333-333333333333',
    true
  );
  perform set_config('request.jwt.claims', '{"is_anonymous": false}', true);
  set local role authenticated;
  perform public.claim_robot(created.pair_code);
  reset role;

  if (
    select owner_id from public.robots where id = created.robot_id
  ) is distinct from '33333333-3333-4333-8333-333333333333' then
    raise exception 'regenerated code did not claim';
  end if;
end
$$;

do $$
declare
  created record;
begin
  -- Code still present but an owner is already set: distinct error.
  perform set_config(
    'request.jwt.claim.sub',
    '66666666-6666-4666-8666-666666666666',
    true
  );
  perform set_config('request.jwt.claims', '{"is_anonymous": true}', true);
  set local role authenticated;
  select * into created from public.register_device('Kevin');
  reset role;

  update public.robots
    set owner_id = '22222222-2222-4222-8222-222222222222'
    where id = created.robot_id;

  perform set_config(
    'request.jwt.claim.sub',
    '33333333-3333-4333-8333-333333333333',
    true
  );
  perform set_config('request.jwt.claims', '{"is_anonymous": false}', true);
  set local role authenticated;
  begin
    perform public.claim_robot(created.pair_code);
    raise exception 'already-paired robot was claimed again';
  exception
    when insufficient_privilege then
      if sqlerrm not like '%already paired%' then
        raise exception 'unexpected already-paired error: %', sqlerrm;
      end if;
  end;
  reset role;

  -- The phone's next poll drops a leftover code on a robot that has an owner.
  perform set_config(
    'request.jwt.claim.sub',
    '66666666-6666-4666-8666-666666666666',
    true
  );
  perform set_config('request.jwt.claims', '{"is_anonymous": true}', true);
  set local role authenticated;
  select * into created from public.register_device('Kevin');
  reset role;

  if not created.paired or created.pair_code is not null or (
    select pair_code is null and owner_id = '22222222-2222-4222-8222-222222222222'
    from public.robots
    where id = created.robot_id
  ) is not true then
    raise exception 'paired poll did not clear the leftover code';
  end if;
end
$$;

-- Row security and renames --------------------------------------------------

do $$
declare
  robot uuid;
  visible int;
  affected int;
begin
  select id into robot
  from public.robots
  where device_user_id = '11111111-1111-4111-8111-111111111111';

  -- Owner can rename. The phone's later poll must not undo it.
  perform set_config(
    'request.jwt.claim.sub',
    '22222222-2222-4222-8222-222222222222',
    true
  );
  perform set_config('request.jwt.claims', '{"is_anonymous": false}', true);
  set local role authenticated;

  update public.robots set name = 'Field mouse' where id = robot;
  get diagnostics affected = row_count;
  if affected <> 1 then
    raise exception 'owner rename affected % rows', affected;
  end if;

  begin
    update public.robots
      set owner_id = '33333333-3333-4333-8333-333333333333'
      where id = robot;
    raise exception 'owner updated owner_id';
  exception
    when insufficient_privilege then
      null;
  end;

  begin
    update public.robots set name = '   ' where id = robot;
    raise exception 'blank name was stored';
  exception
    when check_violation then
      null;
  end;

  reset role;

  perform set_config(
    'request.jwt.claim.sub',
    '11111111-1111-4111-8111-111111111111',
    true
  );
  perform set_config('request.jwt.claims', '{"is_anonymous": true}', true);
  set local role authenticated;

  select count(*) into visible from public.robots;
  if visible <> 1 then
    raise exception 'device should see exactly its robot, saw %', visible;
  end if;

  update public.robots set name = 'Hacked' where id = robot;
  get diagnostics affected = row_count;
  if affected <> 0 then
    raise exception 'device was able to rename';
  end if;

  perform 1 from public.register_device('Hacked');
  reset role;

  if (select name from public.robots where id = robot) is distinct from 'Field mouse' then
    raise exception 'operator rename did not stick';
  end if;

  perform set_config(
    'request.jwt.claim.sub',
    '44444444-4444-4444-8444-444444444444',
    true
  );
  perform set_config('request.jwt.claims', '{"is_anonymous": false}', true);
  set local role authenticated;

  select count(*) into visible from public.robots;
  if visible <> 0 then
    raise exception 'stranger can see robots';
  end if;

  delete from public.robots where id = robot;
  get diagnostics affected = row_count;
  if affected <> 0 then
    raise exception 'stranger deleted a robot';
  end if;

  reset role;

  perform set_config(
    'request.jwt.claim.sub',
    '22222222-2222-4222-8222-222222222222',
    true
  );
  set local role authenticated;
  delete from public.robots where id = robot;
  get diagnostics affected = row_count;
  if affected <> 1 then
    raise exception 'owner delete affected % rows', affected;
  end if;
  reset role;

  if exists (select 1 from public.robots where id = robot) then
    raise exception 'owner delete left the row';
  end if;

  -- The phone's next poll creates a new unpaired robot.
  perform set_config(
    'request.jwt.claim.sub',
    '11111111-1111-4111-8111-111111111111',
    true
  );
  perform set_config('request.jwt.claims', '{"is_anonymous": true}', true);
  set local role authenticated;
  perform 1 from public.register_device('Scout');
  reset role;

  if (
    select owner_id is null and pair_code is not null
    from public.robots
    where device_user_id = '11111111-1111-4111-8111-111111111111'
  ) is not true then
    raise exception 'deleted robot did not come back unpaired';
  end if;
end
$$;

-- Removing the operator unpairs the phone and the next poll mints a code.

do $$
declare
  robot uuid;
  code text;
begin
  select id into robot
  from public.robots
  where device_user_id = '55555555-5555-4555-8555-555555555555';

  delete from auth.users where id = '33333333-3333-4333-8333-333333333333';

  if (select owner_id from public.robots where id = robot) is not null then
    raise exception 'owner delete should null owner_id';
  end if;

  perform set_config(
    'request.jwt.claim.sub',
    '55555555-5555-4555-8555-555555555555',
    true
  );
  perform set_config('request.jwt.claims', '{"is_anonymous": true}', true);
  set local role authenticated;
  select pair_code into code from public.register_device('Kevin');
  reset role;

  if code is null
     or code !~ '^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$'
  then
    raise exception 'unpaired phone did not receive a new code, got %', code;
  end if;
end
$$;

-- Waitlist ------------------------------------------------------------------

do $$
begin
  set local role anon;
  begin
    insert into public.waitlist (email) values ('anon@example.com');
    raise exception 'anon inserted into waitlist';
  exception
    when insufficient_privilege then
      null;
  end;
  reset role;

  set local role authenticated;
  begin
    select count(*) from public.waitlist;
    raise exception 'authenticated read the waitlist';
  exception
    when insufficient_privilege then
      null;
  end;
  reset role;

  set local session authorization service_role;
  insert into public.waitlist (email, source) values ('Fan@Example.com', 'landing');

  begin
    insert into public.waitlist (email) values ('fan@example.com');
    raise exception 'citext unique constraint missed a case variant';
  exception
    when unique_violation then
      null;
  end;

  begin
    insert into public.waitlist (email) values ('not-an-email');
    raise exception 'malformed email was stored';
  exception
    when check_violation then
      null;
  end;

  reset session authorization;

  if (select count(*) from public.waitlist) <> 1 then
    raise exception 'waitlist row count is wrong';
  end if;
end
$$;

-- Realtime authorization ----------------------------------------------------

do $$
declare
  robot uuid;
  visible int;
begin
  select id into robot
  from public.robots
  where device_user_id = '11111111-1111-4111-8111-111111111111';

  perform set_config(
    'request.jwt.claim.sub',
    '11111111-1111-4111-8111-111111111111',
    true
  );
  perform set_config('request.jwt.claims', '{"is_anonymous": true}', true);
  perform set_config('realtime.topic', 'robot:' || robot::text, true);
  set local role authenticated;

  insert into realtime.messages (extension) values ('broadcast');
  insert into realtime.messages (extension) values ('presence');

  select count(*) into visible from realtime.messages;
  if visible <> 2 then
    raise exception 'device should see broadcast and presence, saw %', visible;
  end if;

  begin
    insert into realtime.messages (extension) values ('postgres_changes');
    raise exception 'device sent a non-signal extension';
  exception
    when insufficient_privilege then
      null;
  end;

  reset role;

  -- Same rows, wrong topic: the topic comes from the join, not the row.
  perform set_config(
    'request.jwt.claim.sub',
    '11111111-1111-4111-8111-111111111111',
    true
  );
  perform set_config(
    'realtime.topic',
    'robot:99999999-9999-4999-8999-999999999999',
    true
  );
  set local role authenticated;
  select count(*) into visible from realtime.messages;
  if visible <> 0 then
    raise exception 'device read another topic';
  end if;

  begin
    insert into realtime.messages (extension) values ('broadcast');
    raise exception 'device sent on another topic';
  exception
    when insufficient_privilege then
      null;
  end;
  reset role;

  -- Operator who does not own this robot.
  perform set_config(
    'request.jwt.claim.sub',
    '44444444-4444-4444-8444-444444444444',
    true
  );
  perform set_config('request.jwt.claims', '{"is_anonymous": false}', true);
  perform set_config('realtime.topic', 'robot:' || robot::text, true);
  set local role authenticated;
  select count(*) into visible from realtime.messages;
  if visible <> 0 then
    raise exception 'stranger read the robot channel';
  end if;
  reset role;

  -- A topic that is not a robot uuid does not error; it denies.
  perform set_config(
    'request.jwt.claim.sub',
    '11111111-1111-4111-8111-111111111111',
    true
  );
  perform set_config('realtime.topic', 'not-a-robot', true);
  set local role authenticated;
  select count(*) into visible from realtime.messages;
  if visible <> 0 then
    raise exception 'malformed topic was allowed';
  end if;
  reset role;

  -- Direct call outside a Realtime check returns null.
  perform set_config('realtime.topic', '', true);
  if private.robot_id_from_realtime_topic() is not null then
    raise exception 'topic helper leaked a robot id with no topic set';
  end if;
end
$$;

-- Several codes, all in the alphabet and all distinct.

do $$
declare
  i integer;
  user_id uuid;
  created record;
  codes text[] := '{}';
begin
  for i in 1..30 loop
    user_id := gen_random_uuid();
    insert into auth.users (id, is_anonymous) values (user_id, true);
    perform set_config('request.jwt.claim.sub', user_id::text, true);
    perform set_config('request.jwt.claims', '{"is_anonymous": true}', true);
    set local role authenticated;
    select * into created from public.register_device(null);
    reset role;

    if created.pair_code !~ '^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$' then
      raise exception 'generated code % failed the alphabet', created.pair_code;
    end if;
    if created.pair_code = any (codes) then
      raise exception 'duplicate pair code %', created.pair_code;
    end if;
    codes := codes || created.pair_code;
  end loop;
end
$$;

-- Trips (20261207120000_trips.sql) -----------------------------------------

insert into auth.users (id, email, is_anonymous) values
  ('a1111111-1111-4111-8111-111111111111', null, true),
  ('a2222222-2222-4222-8222-222222222222', null, true),
  ('a3333333-3333-4333-8333-333333333333', null, true),
  ('b1111111-1111-4111-8111-111111111111', 'trip-owner@example.com', false),
  ('b2222222-2222-4222-8222-222222222222', 'trip-stranger@example.com', false);

-- Two paired robots with different owners, one unpaired.
insert into public.robots (id, device_user_id, owner_id, name) values
  ('c1111111-1111-4111-8111-111111111111', 'a1111111-1111-4111-8111-111111111111', 'b1111111-1111-4111-8111-111111111111', 'Tripper'),
  ('c2222222-2222-4222-8222-222222222222', 'a2222222-2222-4222-8222-222222222222', 'b2222222-2222-4222-8222-222222222222', 'Other'),
  ('c3333333-3333-4333-8333-333333333333', 'a3333333-3333-4333-8333-333333333333', null, 'Unpaired');

do $$
begin
  if has_table_privilege('anon', 'public.trips', 'insert')
     or has_table_privilege('authenticated', 'public.trips', 'insert')
     or has_table_privilege('anon', 'public.trip_points', 'select')
     or has_table_privilege('authenticated', 'public.trip_points', 'insert')
     or has_column_privilege('anon', 'public.trips', 'robot_id', 'select')
     or not has_column_privilege('anon', 'public.trips', 'distance_m', 'select')
     or has_column_privilege('authenticated', 'public.trips', 'distance_m', 'update')
     or not has_column_privilege('authenticated', 'public.trips', 'is_public', 'update')
     or not has_column_privilege('authenticated', 'public.trips', 'note', 'update')
  then
    raise exception 'trips table privileges are wrong';
  end if;

  if not has_function_privilege('authenticated', 'public.record_trip(jsonb)', 'execute')
     or not has_function_privilege('authenticated', 'public.record_trip_points(uuid, jsonb)', 'execute')
     or has_function_privilege('anon', 'public.record_trip(jsonb)', 'execute')
     or has_function_privilege('anon', 'public.record_trip_points(uuid, jsonb)', 'execute')
     or not has_function_privilege('anon', 'public.public_trip_route(uuid)', 'execute')
     or has_function_privilege('authenticated', 'private.calling_robot()', 'execute')
  then
    raise exception 'trip function privileges are wrong';
  end if;

  if not exists (
    select 1
    from pg_index i
    join pg_class c on c.oid = i.indexrelid
    where i.indrelid = 'public.trip_points'::regclass
      and i.indisprimary
      and pg_get_indexdef(i.indexrelid) like '%(trip_id, ts)%'
  ) then
    raise exception 'trip_points should be indexed on (trip_id, ts)';
  end if;
end
$$;

-- The phone uploads its trip, twice: the second time is a retry.
do $$
declare
  trip_id uuid;
  added integer;
  points jsonb;
begin
  perform set_config('request.jwt.claim.sub', 'a1111111-1111-4111-8111-111111111111', true);
  perform set_config('request.jwt.claims', '{"is_anonymous": true}', true);
  set local role authenticated;

  trip_id := public.record_trip(jsonb_build_object(
    'id', 'd1111111-1111-4111-8111-111111111111',
    'started_at', '2026-12-07T10:00:00Z',
    'ended_at', '2026-12-07T10:10:00Z',
    'distance_m', 480.5,
    'duration_s', 600,
    'moving_s', 400,
    'max_speed_mps', 1.4,
    'avg_speed_mps', 1.2,
    'min_motor_mv', 6900,
    'link_drops', 1
  ));
  if trip_id <> 'd1111111-1111-4111-8111-111111111111' then
    raise exception 'record_trip returned the wrong id';
  end if;

  -- Retry with a later end: updates the summary, does not fail.
  perform public.record_trip(jsonb_build_object(
    'id', 'd1111111-1111-4111-8111-111111111111',
    'started_at', '2026-12-07T10:00:00Z',
    'ended_at', '2026-12-07T10:11:00Z',
    'distance_m', 500,
    'duration_s', 660,
    'moving_s', 400,
    'max_speed_mps', 1.4,
    'avg_speed_mps', 1.25,
    'min_motor_mv', 6900,
    'link_drops', 1
  ));

  -- 51 samples, 10 m apart going north: a 500 m route.
  select jsonb_agg(jsonb_build_object(
    'ts', '2026-12-07T10:00:00Z'::timestamptz + make_interval(secs => g),
    'lat', 48.0 + g * 10 / 111195.0,
    'lon', 17.0,
    'accuracy_m', 5,
    'speed_mps', 1.2,
    'cmd_l', 60,
    'cmd_r', 60,
    'motor_mv', 7000,
    'phone_battery_pct', 80,
    'phone_temp_c', 31.5,
    'rtt_ms', 90,
    'loss_pct', 0.5,
    'link_live', g <> 20
  ))
    into points
  from generate_series(0, 50) as g;

  added := public.record_trip_points(trip_id, points);
  if added <> 51 then
    raise exception 'expected 51 new points, got %', added;
  end if;
  added := public.record_trip_points(trip_id, points);
  if added <> 0 then
    raise exception 'a retried batch should add nothing, added %', added;
  end if;

  -- The phone cannot read or publish trips through the table.
  if exists (select 1 from public.trips where id = trip_id and not is_public) then
    raise exception 'the phone should not read its private trips';
  end if;
  reset role;

  if (select duration_s from public.trips where id = trip_id) <> 660 then
    raise exception 'retry did not update the summary';
  end if;
end
$$;

-- Callers that may not write.
do $$
declare
  failed boolean;
begin
  -- Unpaired robot.
  perform set_config('request.jwt.claim.sub', 'a3333333-3333-4333-8333-333333333333', true);
  set local role authenticated;
  failed := false;
  begin
    perform public.record_trip(jsonb_build_object(
      'id', gen_random_uuid(), 'started_at', now(), 'ended_at', now()
    ));
  exception when insufficient_privilege then failed := true;
  end;
  if not failed then raise exception 'an unpaired robot recorded a trip'; end if;
  reset role;

  -- The owner is an operator, not a robot.
  perform set_config('request.jwt.claim.sub', 'b1111111-1111-4111-8111-111111111111', true);
  set local role authenticated;
  failed := false;
  begin
    perform public.record_trip(jsonb_build_object(
      'id', gen_random_uuid(), 'started_at', now(), 'ended_at', now()
    ));
  exception when insufficient_privilege then failed := true;
  end;
  if not failed then raise exception 'an operator recorded a trip as a robot'; end if;
  reset role;

  -- Another robot cannot add points to, or overwrite, this trip.
  perform set_config('request.jwt.claim.sub', 'a2222222-2222-4222-8222-222222222222', true);
  set local role authenticated;
  failed := false;
  begin
    perform public.record_trip_points(
      'd1111111-1111-4111-8111-111111111111',
      '[{"ts": "2026-12-07T11:00:00Z", "lat": 48, "lon": 17}]'
    );
  exception when insufficient_privilege then failed := true;
  end;
  if not failed then raise exception 'another robot added points to a trip'; end if;

  failed := false;
  begin
    perform public.record_trip(jsonb_build_object(
      'id', 'd1111111-1111-4111-8111-111111111111',
      'started_at', '2026-12-07T10:00:00Z',
      'ended_at', '2026-12-07T12:00:00Z',
      'distance_m', 1
    ));
  exception when insufficient_privilege then failed := true;
  end;
  if not failed then raise exception 'another robot overwrote a trip'; end if;
  reset role;

  if (select distance_m from public.trips where id = 'd1111111-1111-4111-8111-111111111111') <> 500 then
    raise exception 'trip summary changed after a refused overwrite';
  end if;
end
$$;

-- Reading and publishing.
do $$
declare
  seen integer;
  changed integer;
  failed boolean;
  first_walked double precision;
begin
  -- Stranger: nothing while private, cannot publish.
  perform set_config('request.jwt.claim.sub', 'b2222222-2222-4222-8222-222222222222', true);
  perform set_config('request.jwt.claims', '{}', true);
  set local role authenticated;
  select count(*) into seen from public.trips where id = 'd1111111-1111-4111-8111-111111111111';
  if seen <> 0 then raise exception 'a stranger saw a private trip'; end if;
  select count(*) into seen from public.trip_points where trip_id = 'd1111111-1111-4111-8111-111111111111';
  if seen <> 0 then raise exception 'a stranger saw private trip points'; end if;
  update public.trips set is_public = true where id = 'd1111111-1111-4111-8111-111111111111';
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'a stranger published a trip'; end if;
  reset role;

  -- Anon: nothing while private, empty route.
  set local role anon;
  select count(*) into seen from public.trips where id = 'd1111111-1111-4111-8111-111111111111';
  if seen <> 0 then raise exception 'anon saw a private trip'; end if;
  select count(*) into seen from public.public_trip_route('d1111111-1111-4111-8111-111111111111');
  if seen <> 0 then raise exception 'the route of a private trip leaked'; end if;
  reset role;

  -- Owner: reads trip and points, publishes with a note.
  perform set_config('request.jwt.claim.sub', 'b1111111-1111-4111-8111-111111111111', true);
  set local role authenticated;
  select count(*) into seen from public.trip_points where trip_id = 'd1111111-1111-4111-8111-111111111111';
  if seen <> 51 then raise exception 'the owner should see 51 points, saw %', seen; end if;
  update public.trips
    set is_public = true, note = 'First field test'
    where id = 'd1111111-1111-4111-8111-111111111111';
  get diagnostics changed = row_count;
  if changed <> 1 then raise exception 'the owner could not publish a trip'; end if;
  failed := false;
  begin
    update public.trips set distance_m = 9999 where id = 'd1111111-1111-4111-8111-111111111111';
  exception when insufficient_privilege then failed := true;
  end;
  if not failed then raise exception 'the owner edited the distance'; end if;
  reset role;

  -- Anon: the public summary and a trimmed route, never raw points or robot_id.
  set local role anon;
  select count(*) into seen
  from public.trips
  where id = 'd1111111-1111-4111-8111-111111111111' and note = 'First field test';
  if seen <> 1 then raise exception 'anon cannot see a public trip'; end if;

  failed := false;
  begin
    perform robot_id from public.trips;
  exception when insufficient_privilege then failed := true;
  end;
  if not failed then raise exception 'anon read robot_id'; end if;

  failed := false;
  begin
    perform 1 from public.trip_points;
  exception when insufficient_privilege then failed := true;
  end;
  if not failed then raise exception 'anon read raw trip points'; end if;

  -- 500 m route, 10 m steps: 150 m off each end leaves 150..350 m, 21 points.
  select count(*) into seen from public.public_trip_route('d1111111-1111-4111-8111-111111111111');
  if seen < 19 or seen > 23 then
    raise exception 'public route should keep about 21 points, kept %', seen;
  end if;
  select (lat - 48.0) * 111195.0 into first_walked
  from public.public_trip_route('d1111111-1111-4111-8111-111111111111')
  order by ts
  limit 1;
  if first_walked < 149 then
    raise exception 'public route starts %.0f m from home', first_walked;
  end if;
  reset role;

  -- A stranger with a session (an anonymous one is free) sees no public summary
  -- through the table, so no robot_id either. The public site reads as anon.
  perform set_config('request.jwt.claim.sub', 'b2222222-2222-4222-8222-222222222222', true);
  set local role authenticated;
  select count(*) into seen from public.trips where id = 'd1111111-1111-4111-8111-111111111111';
  if seen <> 0 then raise exception 'a signed-in stranger read a public trip row with robot_id'; end if;
  reset role;

  -- Deleting the robot deletes its trips and points.
  delete from public.robots where id = 'c1111111-1111-4111-8111-111111111111';
  if exists (select 1 from public.trip_points where trip_id = 'd1111111-1111-4111-8111-111111111111') then
    raise exception 'trip points outlived their robot';
  end if;
end
$$;

-- device key: a phone that lost its session keeps its robot -----------------

insert into auth.users (id, email, is_anonymous) values
  ('e1111111-1111-4111-8111-111111111111', null, true),
  ('e2222222-2222-4222-8222-222222222222', null, true),
  ('e3333333-3333-4333-8333-333333333333', null, true),
  ('e4444444-4444-4444-8444-444444444444', null, true),
  ('e5555555-5555-4555-8555-555555555555', null, true),
  ('e9999999-9999-4999-8999-999999999999', 'keyowner@example.com', false);

do $$
declare
  key_a constant text := repeat('a1', 32);
  key_b constant text := repeat('b2', 32);
  first_row record;
  again record;
  stored record;
  robots_before integer;
begin
  -- First call with a key: a new robot that remembers the key's hash.
  perform set_config('request.jwt.claim.sub', 'e1111111-1111-4111-8111-111111111111', true);
  perform set_config('request.jwt.claims', '{"is_anonymous": true}', true);
  set local role authenticated;
  select * into first_row from public.register_device('Kevin', key_a);
  reset role;

  select device_key_hash into stored from public.robots where id = first_row.robot_id;
  if stored.device_key_hash is distinct from encode(sha256(convert_to(key_a, 'UTF8')), 'hex') then
    raise exception 'register_device did not store the key hash';
  end if;

  if has_column_privilege('authenticated', 'public.robots', 'device_key_hash', 'select')
     or has_column_privilege('authenticated', 'public.robots', 'device_key_hash', 'update')
  then
    raise exception 'clients can read or write device_key_hash';
  end if;

  -- The operator pairs it and renames it.
  update public.robots
    set owner_id = 'e9999999-9999-4999-8999-999999999999', name = 'Rover', pair_code = null, pair_code_expires_at = null
    where id = first_row.robot_id;
  select count(*) into robots_before from public.robots;

  -- The phone lost its session and comes back as a new anonymous user.
  perform set_config('request.jwt.claim.sub', 'e2222222-2222-4222-8222-222222222222', true);
  set local role authenticated;
  select * into again from public.register_device('Kevin', key_a);
  reset role;

  if again.robot_id is distinct from first_row.robot_id or not again.paired or again.pair_code is not null then
    raise exception 'a phone with its key should get its paired robot back';
  end if;
  select * into stored from public.robots where id = first_row.robot_id;
  if stored.device_user_id is distinct from 'e2222222-2222-4222-8222-222222222222'
     or stored.owner_id is distinct from 'e9999999-9999-4999-8999-999999999999'
     or stored.name is distinct from 'Rover'
  then
    raise exception 'the robot moved without its owner or name';
  end if;
  if (select count(*) from public.robots) <> robots_before then
    raise exception 'a lost session made a second robot';
  end if;

  -- Without the key, a new user is a new robot, as before.
  perform set_config('request.jwt.claim.sub', 'e3333333-3333-4333-8333-333333333333', true);
  set local role authenticated;
  select * into again from public.register_device('Kevin');
  reset role;
  if again.robot_id = first_row.robot_id or again.paired then
    raise exception 'a user without the key took a robot';
  end if;

  -- A malformed key is ignored, not used to look up a robot.
  perform set_config('request.jwt.claim.sub', 'e4444444-4444-4444-8444-444444444444', true);
  set local role authenticated;
  select * into again from public.register_device('Kevin', upper(key_a));
  reset role;
  if again.robot_id = first_row.robot_id or again.paired then
    raise exception 'a malformed key took a robot';
  end if;

  -- A robot from before keys learns its key on the next call.
  perform set_config('request.jwt.claim.sub', 'e5555555-5555-4555-8555-555555555555', true);
  set local role authenticated;
  select * into again from public.register_device('Kevin');
  perform 1 from public.register_device('Kevin', key_b);
  reset role;
  if (select device_key_hash from public.robots where id = again.robot_id)
     is distinct from encode(sha256(convert_to(key_b, 'UTF8')), 'hex')
  then
    raise exception 'an existing robot did not learn its key';
  end if;

  -- Deleting the robot forgets the key: the phone starts over unpaired.
  delete from public.robots where id = first_row.robot_id;
  perform set_config('request.jwt.claim.sub', 'e2222222-2222-4222-8222-222222222222', true);
  set local role authenticated;
  select * into again from public.register_device('Kevin', key_a);
  reset role;
  if again.robot_id = first_row.robot_id or again.paired then
    raise exception 'a deleted robot came back';
  end if;
end
$$;

-- public route: parked at home before driving -------------------------------
-- GPS wanders while the robot stands still. Walked distance adds that up, so the
-- route must hide by distance from the ends, not by distance walked.

insert into auth.users (id, email, is_anonymous) values
  ('f1111111-1111-4111-8111-111111111111', 'parked-owner@example.com', false),
  ('f2222222-2222-4222-8222-222222222222', null, true);

insert into public.robots (id, device_user_id, owner_id, name)
values ('f3333333-3333-4333-8333-333333333333', 'f2222222-2222-4222-8222-222222222222', 'f1111111-1111-4111-8111-111111111111', 'Parked');

insert into public.trips (id, robot_id, started_at, ended_at, is_public)
values ('f4444444-4444-4444-8444-444444444444', 'f3333333-3333-4333-8333-333333333333',
        '2026-12-08T10:00:00Z', '2026-12-08T10:20:00Z', true);

-- Five minutes at home, wandering 4 m either way, then 500 m north at 1 m/s.
insert into public.trip_points (trip_id, ts, lat, lon, accuracy_m)
select 'f4444444-4444-4444-8444-444444444444',
       '2026-12-08T10:00:00Z'::timestamptz + make_interval(secs => g),
       48.1 + (case when g % 2 = 0 then 4 else -4 end) / 111195.0, 17.1, 5
from generate_series(0, 299) as g;
insert into public.trip_points (trip_id, ts, lat, lon, accuracy_m)
select 'f4444444-4444-4444-8444-444444444444',
       '2026-12-08T10:05:00Z'::timestamptz + make_interval(secs => g),
       48.1 + g / 111195.0, 17.1, 5
from generate_series(0, 500) as g;
-- A fix with no accuracy at home must not slip through either.
insert into public.trip_points (trip_id, ts, lat, lon, accuracy_m)
values ('f4444444-4444-4444-8444-444444444444', '2026-12-08T10:15:00Z', 48.1, 17.1, null);

do $$
declare
  near_home integer;
  kept integer;
  lats double precision[];
  lons double precision[];
begin
  set local role anon;
  select array_agg(r.lat), array_agg(r.lon) into lats, lons
  from public.public_trip_route('f4444444-4444-4444-8444-444444444444') as r;
  reset role;
  select count(*),
         count(*) filter (where private.meters_between(48.1, 17.1, x.lat, x.lon) < 149)
    into kept, near_home
  from unnest(lats, lons) as x (lat, lon);
  if near_home <> 0 then
    raise exception 'the public route shows % points near home', near_home;
  end if;
  if kept < 190 or kept > 210 then
    raise exception 'the public route should keep about 200 points, kept %', kept;
  end if;
end
$$;

-- guessing game counts --------------------------------------------------------

insert into public.breakdown_guesses (voter_id, km) values
  (gen_random_uuid(), 1.2), (gen_random_uuid(), 1.2), (gen_random_uuid(), 3.9);

do $$
declare
  failed boolean := false;
begin
  if (select count from public.breakdown_guess_counts() where km = 1.2) <> 2 then
    raise exception 'breakdown_guess_counts() miscounted';
  end if;
  set local role anon;
  begin
    perform public.breakdown_guess_counts();
  exception when insufficient_privilege then failed := true;
  end;
  reset role;
  if not failed then raise exception 'anon could count the guesses'; end if;
end
$$;

-- robot mode -------------------------------------------------------------------

insert into auth.users (id, email, is_anonymous) values
  ('0dde0001-0000-4000-8000-000000000001', 'mode-owner@example.com', false),
  ('0dde0002-0000-4000-8000-000000000002', null, true);
insert into public.robots (id, device_user_id, owner_id, name) values
  ('0dde0003-0000-4000-8000-000000000003',
   '0dde0002-0000-4000-8000-000000000002',
   '0dde0001-0000-4000-8000-000000000001',
   'Cam');

do $$
declare
  changed int;
  failed boolean := false;
begin
  if (select mode from public.robots where id = '0dde0003-0000-4000-8000-000000000003') <> 'robot' then
    raise exception 'a robot should start in robot mode';
  end if;

  -- The phone reads its mode but cannot change it.
  perform set_config('request.jwt.claim.sub', '0dde0002-0000-4000-8000-000000000002', true);
  perform set_config('request.jwt.claims', '{"is_anonymous": true}', true);
  set local role authenticated;
  if (select mode from public.robots where id = '0dde0003-0000-4000-8000-000000000003') <> 'robot' then
    raise exception 'the phone could not read its mode';
  end if;
  update public.robots set mode = 'camera' where id = '0dde0003-0000-4000-8000-000000000003';
  get diagnostics changed = row_count;
  reset role;
  if changed <> 0 then raise exception 'the phone changed its own mode'; end if;

  -- The owner switches it.
  perform set_config('request.jwt.claim.sub', '0dde0001-0000-4000-8000-000000000001', true);
  perform set_config('request.jwt.claims', '{"is_anonymous": false}', true);
  set local role authenticated;
  update public.robots set mode = 'camera' where id = '0dde0003-0000-4000-8000-000000000003';
  get diagnostics changed = row_count;
  begin
    update public.robots set mode = 'drone' where id = '0dde0003-0000-4000-8000-000000000003';
  exception when check_violation then failed := true;
  end;
  reset role;
  if changed <> 1 then raise exception 'the owner could not switch the mode'; end if;
  if not failed then raise exception 'an unknown mode was accepted'; end if;
  if (select mode from public.robots where id = '0dde0003-0000-4000-8000-000000000003') <> 'camera' then
    raise exception 'the mode did not switch to camera';
  end if;
end
$$;

-- camera events ----------------------------------------------------------------

do $$
declare
  failed boolean;
  seen int;
begin
  -- The phone of robot 0dde0003 records motion for itself.
  perform set_config('request.jwt.claim.sub', '0dde0002-0000-4000-8000-000000000002', true);
  perform set_config('request.jwt.claims', '{"is_anonymous": true}', true);
  set local role authenticated;
  insert into public.camera_events (robot_id, at, score)
    values ('0dde0003-0000-4000-8000-000000000003', now(), 0.12);

  -- Not for someone else's robot.
  failed := false;
  begin
    insert into public.camera_events (robot_id, at, score)
      values ('c1111111-1111-4111-8111-111111111111', now(), 0.12);
  exception when insufficient_privilege then failed := true;
  end;
  if not failed then raise exception 'a phone recorded motion for another robot'; end if;

  -- Not with a clock far in the past, nor a score above 1.
  failed := false;
  begin
    insert into public.camera_events (robot_id, at, score)
      values ('0dde0003-0000-4000-8000-000000000003', now() - interval '30 days', 0.1);
  exception when check_violation then failed := true;
  end;
  if not failed then raise exception 'an event 30 days old was accepted'; end if;
  failed := false;
  begin
    insert into public.camera_events (robot_id, at, score)
      values ('0dde0003-0000-4000-8000-000000000003', now(), 1.5);
  exception when check_violation then failed := true;
  end;
  if not failed then raise exception 'a score above 1 was accepted'; end if;
  reset role;

  -- The owner sees it; a stranger does not.
  perform set_config('request.jwt.claim.sub', '0dde0001-0000-4000-8000-000000000001', true);
  perform set_config('request.jwt.claims', '{"is_anonymous": false}', true);
  set local role authenticated;
  select count(*) into seen from public.camera_events where robot_id = '0dde0003-0000-4000-8000-000000000003';
  reset role;
  if seen <> 1 then raise exception 'the owner saw % events, expected 1', seen; end if;

  perform set_config('request.jwt.claim.sub', 'b1111111-1111-4111-8111-111111111111', true);
  set local role authenticated;
  select count(*) into seen from public.camera_events;
  reset role;
  if seen <> 0 then raise exception 'a stranger saw % camera events', seen; end if;

  -- Gone with the robot.
  delete from public.robots where id = '0dde0003-0000-4000-8000-000000000003';
  if exists (select 1 from public.camera_events where robot_id = '0dde0003-0000-4000-8000-000000000003') then
    raise exception 'camera events outlived their robot';
  end if;
end
$$;

-- camera clips -----------------------------------------------------------------

insert into auth.users (id, email, is_anonymous) values
  ('0c1d0001-0000-4000-8000-000000000001', 'clip-owner@example.com', false),
  ('0c1d0002-0000-4000-8000-000000000002', null, true),
  ('0c1d0004-0000-4000-8000-000000000004', null, true);
insert into public.robots (id, device_user_id, owner_id, name, mode) values
  ('0c1d0003-0000-4000-8000-000000000003',
   '0c1d0002-0000-4000-8000-000000000002',
   '0c1d0001-0000-4000-8000-000000000001',
   'Clip cam', 'camera'),
  ('0c1d0005-0000-4000-8000-000000000005',
   '0c1d0004-0000-4000-8000-000000000004',
   null,
   'Other cam', 'camera');

do $$
declare
  failed boolean;
  seen int;
  clip constant text := '0c1d0003-0000-4000-8000-000000000003/0c1d00c1-0000-4000-8000-0000000000c1.mp4';
begin
  if (select public from storage.buckets where id = 'camera-clips') then
    raise exception 'the clip bucket is public';
  end if;
  if public.camera_clip_robot('0c1d0003-0000-4000-8000-000000000003/x.mp4') is not null
     or public.camera_clip_robot('../0c1d0003-0000-4000-8000-000000000003/0c1d00c1-0000-4000-8000-0000000000c1.mp4') is not null
     or public.camera_clip_robot(clip || '.mp4') is not null then
    raise exception 'a clip name outside <robot>/<clip>.mp4 was read as a robot';
  end if;

  -- The phone writes an event with its clip and uploads the clip.
  perform set_config('request.jwt.claim.sub', '0c1d0002-0000-4000-8000-000000000002', true);
  perform set_config('request.jwt.claims', '{"is_anonymous": true}', true);
  set local role authenticated;
  insert into public.camera_events (robot_id, at, score, clip_id)
    values ('0c1d0003-0000-4000-8000-000000000003', now(), 0.2, '0c1d00c1-0000-4000-8000-0000000000c1');
  insert into storage.objects (bucket_id, name) values ('camera-clips', clip);

  -- Not into another robot's folder, nor a name of its own making.
  failed := false;
  begin
    insert into storage.objects (bucket_id, name)
      values ('camera-clips', '0c1d0005-0000-4000-8000-000000000005/0c1d00c2-0000-4000-8000-0000000000c2.mp4');
  exception when insufficient_privilege then failed := true;
  end;
  if not failed then raise exception 'a phone uploaded a clip for another robot'; end if;
  failed := false;
  begin
    insert into storage.objects (bucket_id, name)
      values ('camera-clips', '0c1d0003-0000-4000-8000-000000000003/notes.txt');
  exception when insufficient_privilege then failed := true;
  end;
  if not failed then raise exception 'a phone uploaded a file that is not a clip'; end if;
  reset role;

  -- The owner sees the clip but cannot delete it; strangers and other phones see nothing.
  perform set_config('request.jwt.claim.sub', '0c1d0001-0000-4000-8000-000000000001', true);
  perform set_config('request.jwt.claims', '{"is_anonymous": false}', true);
  set local role authenticated;
  select count(*) into seen from storage.objects where bucket_id = 'camera-clips';
  if seen <> 1 then raise exception 'the owner saw % clips, expected 1', seen; end if;
  delete from storage.objects where name = clip;
  reset role;
  if not exists (select 1 from storage.objects where name = clip) then
    raise exception 'the owner deleted a clip';
  end if;

  perform set_config('request.jwt.claim.sub', '0c1d0004-0000-4000-8000-000000000004', true);
  perform set_config('request.jwt.claims', '{"is_anonymous": true}', true);
  set local role authenticated;
  select count(*) into seen from storage.objects where bucket_id = 'camera-clips';
  if seen <> 0 then raise exception 'another phone saw % clips', seen; end if;
  delete from storage.objects where name = clip;
  reset role;
  if not exists (select 1 from storage.objects where name = clip) then
    raise exception 'another phone deleted a clip';
  end if;

  -- The phone clears its own old clips.
  perform set_config('request.jwt.claim.sub', '0c1d0002-0000-4000-8000-000000000002', true);
  set local role authenticated;
  delete from storage.objects where name = clip;
  reset role;
  if exists (select 1 from storage.objects where name = clip) then
    raise exception 'the phone could not delete its own clip';
  end if;

  -- One clip belongs to one event.
  failed := false;
  begin
    insert into public.camera_events (robot_id, at, score, clip_id)
      values ('0c1d0003-0000-4000-8000-000000000003', now(), 0.3, '0c1d00c1-0000-4000-8000-0000000000c1');
  exception when unique_violation then failed := true;
  end;
  if not failed then raise exception 'two events shared a clip'; end if;
end
$$;

-- motion alerts ----------------------------------------------------------------

insert into auth.users (id, email, is_anonymous) values
  ('0a1e0001-0000-4000-8000-000000000001', 'alert-owner@example.com', false),
  ('0a1e0002-0000-4000-8000-000000000002', null, true);
insert into public.robots (id, device_user_id, owner_id, name, mode) values
  ('0a1e0003-0000-4000-8000-000000000003',
   '0a1e0002-0000-4000-8000-000000000002',
   '0a1e0001-0000-4000-8000-000000000001',
   'Door cam', 'camera');

do $$
declare
  failed boolean;
  changed int;
  robot constant uuid := '0a1e0003-0000-4000-8000-000000000003';
begin
  -- Off by default: nothing goes out.
  if public.claim_motion_alert(robot, 600) then
    raise exception 'an alert went out with alerts off';
  end if;

  -- The phone cannot switch alerts on for its owner, nor claim an alert itself.
  perform set_config('request.jwt.claim.sub', '0a1e0002-0000-4000-8000-000000000002', true);
  perform set_config('request.jwt.claims', '{"is_anonymous": true}', true);
  set local role authenticated;
  update public.robots set motion_alerts = true where id = robot;
  get diagnostics changed = row_count;
  failed := false;
  begin
    perform public.claim_motion_alert(robot, 0);
  exception when insufficient_privilege then failed := true;
  end;
  reset role;
  if changed <> 0 then raise exception 'the phone switched alerts on'; end if;
  if not failed then raise exception 'the phone could claim an alert'; end if;

  -- The owner switches them on and can read the switch, but not the send time.
  perform set_config('request.jwt.claim.sub', '0a1e0001-0000-4000-8000-000000000001', true);
  perform set_config('request.jwt.claims', '{"is_anonymous": false}', true);
  set local role authenticated;
  update public.robots set motion_alerts = true where id = robot;
  get diagnostics changed = row_count;
  if not (select motion_alerts from public.robots where id = robot) then
    raise exception 'the owner could not read the alert switch';
  end if;
  failed := false;
  begin
    perform motion_alert_at from public.robots where id = robot;
  exception when insufficient_privilege then failed := true;
  end;
  reset role;
  if changed <> 1 then raise exception 'the owner could not switch alerts on'; end if;
  if not failed then raise exception 'the owner could read motion_alert_at'; end if;

  -- One alert, then quiet until the gap has passed.
  if not public.claim_motion_alert(robot, 600) then raise exception 'the first alert was refused'; end if;
  if public.claim_motion_alert(robot, 600) then raise exception 'a second alert went out within the gap'; end if;
  update public.robots set motion_alert_at = now() - interval '11 minutes' where id = robot;
  if not public.claim_motion_alert(robot, 600) then raise exception 'an alert after the gap was refused'; end if;

  -- A failed send frees the slot.
  perform public.release_motion_alert(robot);
  if not public.claim_motion_alert(robot, 600) then raise exception 'a released alert stayed claimed'; end if;

  -- No owner, no alert.
  update public.robots set owner_id = null, motion_alert_at = null where id = robot;
  if public.claim_motion_alert(robot, 0) then raise exception 'an alert went out for an unpaired robot'; end if;
end
$$;

-- camera tamper -----------------------------------------------------------------

insert into auth.users (id, email, is_anonymous) values
  ('0a7a0001-0000-4000-8000-000000000001', 'tamper-owner@example.com', false),
  ('0a7a0002-0000-4000-8000-000000000002', null, true);
insert into public.robots (id, device_user_id, owner_id, name, mode) values
  ('0a7a0003-0000-4000-8000-000000000003',
   '0a7a0002-0000-4000-8000-000000000002',
   '0a7a0001-0000-4000-8000-000000000001',
   'Hall cam', 'camera');

do $$
declare
  failed boolean;
  changed int;
  robot constant uuid := '0a7a0003-0000-4000-8000-000000000003';
begin
  -- The phone writes covered and moved events; anything else is refused.
  perform set_config('request.jwt.claim.sub', '0a7a0002-0000-4000-8000-000000000002', true);
  perform set_config('request.jwt.claims', '{"is_anonymous": true}', true);
  set local role authenticated;
  insert into public.camera_events (robot_id, at, score, kind) values (robot, now(), 1, 'covered');
  insert into public.camera_events (robot_id, at, score, kind) values (robot, now(), 1, 'moved');
  insert into public.camera_events (robot_id, at, score) values (robot, now(), 0.1);
  failed := false;
  begin
    insert into public.camera_events (robot_id, at, score, kind) values (robot, now(), 1, 'stolen');
  exception when check_violation then failed := true;
  end;
  -- Nor can it switch the owner's alerts on.
  update public.robots set health_alerts = true where id = robot;
  get diagnostics changed = row_count;
  reset role;
  if not failed then raise exception 'an unknown event kind was accepted'; end if;
  if changed <> 0 then raise exception 'the phone switched health alerts on'; end if;
  if (select count(*) from public.camera_events where robot_id = robot and kind = 'motion') <> 1 then
    raise exception 'an event without a kind was not motion';
  end if;

  -- Off by default; the owner switches them on.
  if public.claim_tamper_alert(robot, 600) then raise exception 'a tamper alert went out with alerts off'; end if;
  perform set_config('request.jwt.claim.sub', '0a7a0001-0000-4000-8000-000000000001', true);
  perform set_config('request.jwt.claims', '{"is_anonymous": false}', true);
  set local role authenticated;
  update public.robots set health_alerts = true where id = robot;
  get diagnostics changed = row_count;
  if not (select health_alerts from public.robots where id = robot) then
    raise exception 'the owner could not read the health switch';
  end if;
  failed := false;
  begin
    perform public.claim_tamper_alert(robot, 0);
  exception when insufficient_privilege then failed := true;
  end;
  reset role;
  if changed <> 1 then raise exception 'the owner could not switch health alerts on'; end if;
  if not failed then raise exception 'the owner could claim a tamper alert'; end if;

  -- One per gap, independent of motion alerts; a release frees it.
  if not public.claim_tamper_alert(robot, 600) then raise exception 'the first tamper alert was refused'; end if;
  if public.claim_tamper_alert(robot, 600) then raise exception 'a second tamper alert went out within the gap'; end if;
  perform public.release_tamper_alert(robot);
  if not public.claim_tamper_alert(robot, 600) then raise exception 'a released tamper alert stayed claimed'; end if;
  if (select motion_alert_at from public.robots where id = robot) is not null then
    raise exception 'a tamper alert touched the motion throttle';
  end if;
end
$$;

-- camera heartbeat and health alerts ---------------------------------------------

insert into auth.users (id, email, is_anonymous) values
  ('0b0b0001-0000-4000-8000-000000000001', 'health-owner@example.com', false),
  ('0b0b0002-0000-4000-8000-000000000002', null, true),
  ('0b0b0004-0000-4000-8000-000000000004', null, true);
insert into public.robots (id, device_user_id, owner_id, name, mode, health_alerts) values
  ('0b0b0003-0000-4000-8000-000000000003',
   '0b0b0002-0000-4000-8000-000000000002',
   '0b0b0001-0000-4000-8000-000000000001',
   'Garden cam', 'camera', true),
  ('0b0b0005-0000-4000-8000-000000000005',
   '0b0b0004-0000-4000-8000-000000000004',
   '0b0b0001-0000-4000-8000-000000000001',
   'Quiet cam', 'camera', false);

do $$
declare
  failed boolean;
  rows int;
  kinds text;
  robot constant uuid := '0b0b0003-0000-4000-8000-000000000003';
  quiet_robot constant uuid := '0b0b0005-0000-4000-8000-000000000005';
begin
  -- The phone beats for its own robot; a nonsense battery is stored as unknown.
  perform set_config('request.jwt.claim.sub', '0b0b0002-0000-4000-8000-000000000002', true);
  perform set_config('request.jwt.claims', '{"is_anonymous": true}', true);
  set local role authenticated;
  perform public.camera_heartbeat(140, true);
  failed := false;
  begin
    perform public.claim_health_alerts(300, 120);
  exception when insufficient_privilege then failed := true;
  end;
  reset role;
  if not failed then raise exception 'a phone could claim health alerts'; end if;
  if (select heartbeat_at is null or battery is not null or charging is not true
      from public.robots where id = robot) then
    raise exception 'the heartbeat was not stored as expected';
  end if;

  -- Alive and charging: nothing to say.
  if exists (select 1 from public.claim_health_alerts(300, 120)) then
    raise exception 'a healthy camera produced an alert';
  end if;

  -- Off the charger: remembered from the first beat, reported after two minutes, once.
  set local role authenticated;
  perform public.camera_heartbeat(80, false);
  reset role;
  if exists (select 1 from public.claim_health_alerts(300, 120)) then
    raise exception 'unplugged was reported at once';
  end if;
  update public.robots set unplugged_since = now() - interval '3 minutes' where id = robot;
  select string_agg(kind, ',') into kinds from public.claim_health_alerts(300, 120);
  if kinds is distinct from 'unplugged' then raise exception 'expected unplugged, got %', kinds; end if;
  if exists (select 1 from public.claim_health_alerts(300, 120)) then
    raise exception 'unplugged was reported twice';
  end if;

  -- A failed e-mail is tried again.
  perform public.release_health_alert(robot, 'unplugged');
  select count(*) into rows from public.claim_health_alerts(300, 120);
  if rows <> 1 then raise exception 'a released unplugged alert was not tried again'; end if;

  -- Back on the charger: the mark clears without an e-mail.
  set local role authenticated;
  perform public.camera_heartbeat(81, true);
  reset role;
  if exists (select 1 from public.claim_health_alerts(300, 120)) then
    raise exception 'charging again sent an e-mail';
  end if;
  if (select power_alert_at from public.robots where id = robot) is not null then
    raise exception 'charging again did not clear the unplugged mark';
  end if;

  -- Gone quiet: offline once, then back online once.
  update public.robots set heartbeat_at = now() - interval '6 minutes' where id in (robot, quiet_robot);
  select string_agg(kind, ',') into kinds from public.claim_health_alerts(300, 120);
  if kinds is distinct from 'offline' then raise exception 'expected offline (only where alerts are on), got %', kinds; end if;
  if exists (select 1 from public.claim_health_alerts(300, 120)) then
    raise exception 'offline was reported twice';
  end if;
  set local role authenticated;
  perform public.camera_heartbeat(81, false);
  reset role;
  select string_agg(kind, ',') into kinds from public.claim_health_alerts(300, 120);
  if kinds is distinct from 'online' then raise exception 'expected online, got %', kinds; end if;
  if (select offline_alert_at from public.robots where id = robot) is not null then
    raise exception 'back online did not clear the offline mark';
  end if;

  -- The phone cannot touch another robot's heartbeat.
  perform set_config('request.jwt.claim.sub', '0b0b0004-0000-4000-8000-000000000004', true);
  set local role authenticated;
  perform public.camera_heartbeat(10, false);
  reset role;
  if (select battery from public.robots where id = robot) <> 81 then
    raise exception 'one phone changed another robot''s heartbeat';
  end if;

  -- Robot mode: no offline alert.
  update public.robots set mode = 'robot', heartbeat_at = now() - interval '1 hour' where id = robot;
  if exists (select 1 from public.claim_health_alerts(300, 120)) then
    raise exception 'a robot in robot mode was reported offline';
  end if;
end
$$;

-- waitlist confirmation -----------------------------------------------------------

do $$
begin
  -- The Data API runs with extensions on the search path (Supabase's default), so
  -- citext's own case-insensitive = applies; the web looks addresses up that way.
  set local search_path = public, extensions;
  insert into public.waitlist (email, source) values ('Confirm.Me@Example.com', 'landing');
  if (select confirmed_at from public.waitlist where email = 'confirm.me@example.com') is not null then
    raise exception 'a new waitlist address started confirmed';
  end if;
  update public.waitlist set confirmed_at = now() where email = 'CONFIRM.ME@example.com';
  if (select confirmed_at from public.waitlist where email = 'confirm.me@example.com') is null then
    raise exception 'confirming by address (any case) did not stick';
  end if;
  -- Still no access for signed-in users or the public.
  set local role authenticated;
  begin
    perform 1 from public.waitlist;
    raise exception 'authenticated could read the waitlist';
  exception when insufficient_privilege then null;
  end;
  reset role;
end
$$;
