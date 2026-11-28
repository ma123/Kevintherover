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

  if not has_function_privilege('authenticated', 'public.register_device(text)', 'execute')
     or not has_function_privilege('authenticated', 'public.claim_robot(text)', 'execute')
     or has_function_privilege('anon', 'public.register_device(text)', 'execute')
     or has_function_privilege('anon', 'public.claim_robot(text)', 'execute')
     or has_function_privilege('service_role', 'public.register_device(text)', 'execute')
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
