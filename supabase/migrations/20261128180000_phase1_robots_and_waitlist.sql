-- Kevin the Rover, phase 1.
--
-- Robots, waitlist, pairing functions, and private Realtime channels.
-- Run once on a Supabase project (SQL editor or `supabase db push`).
--
-- Do not add `alter table realtime.messages enable row level security`.
-- RLS is already on, and that statement aborts the migration before the
-- policies below are created.

create extension if not exists citext with schema extensions;

-- Functions the Data API must not expose. `public` is on the API schema
-- list; `private` is not. Do not add `private` to Exposed schemas.
create schema if not exists private;

revoke all on schema private from public;
grant usage on schema private to authenticated;

create or replace function private.generate_pair_code()
returns text
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  -- Crockford-style, without I, O, 0, or 1. 32 symbols, so a byte modulo
  -- 32 has no bias. Six characters, about one billion values.
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea := pg_catalog.substring(
    pg_catalog.uuid_send(pg_catalog.gen_random_uuid()),
    1,
    6
  );
  result text := '';
  i integer;
begin
  for i in 0..5 loop
    result := result || pg_catalog.substr(
      alphabet,
      1 + (pg_catalog.get_byte(bytes, i) % 32),
      1
    );
  end loop;
  return result;
end;
$$;

revoke all on function private.generate_pair_code() from public;

-- Parses `robot:<uuid>` from the channel a client is joining.
-- realtime.topic() is empty outside a Realtime authorization check, so a
-- direct call returns null and reveals nothing.
create or replace function private.robot_id_from_realtime_topic()
returns uuid
language sql
stable
security invoker
set search_path = ''
as $$
  select case
    when (select realtime.topic()) ~ '^robot:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    then pg_catalog.substring((select realtime.topic()), 7)::uuid
    else null
  end
$$;

revoke all on function private.robot_id_from_realtime_topic() from public;
grant execute on function private.robot_id_from_realtime_topic() to authenticated;

create table public.robots (
  id uuid primary key default gen_random_uuid(),
  device_user_id uuid not null unique references auth.users (id) on delete cascade,
  owner_id uuid references auth.users (id) on delete set null,
  name text not null default 'Kevin',
  pair_code text unique,
  pair_code_expires_at timestamptz,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint robots_name_ok check (
    char_length(name) between 1 and 64
    and name = btrim(name)
    and name !~ '[[:cntrl:]]'
  )
);

comment on table public.robots is
  'One row per phone. device_user_id is the phone''s anonymous auth user. owner_id is the operator, null until paired. Pair codes are cleared on claim.';

comment on column public.robots.pair_code is
  'Six characters from ABCDEFGHJKLMNPQRSTUVWXYZ23456789. Null after a successful claim. Unique while set.';

create index robots_owner_id_idx on public.robots (owner_id);

-- Full row images so a private postgres-changes listener can see claim,
-- rename, and delete. Signaling itself is broadcast, not postgres changes.
alter table public.robots replica identity full;

alter table public.robots enable row level security;

revoke all on table public.robots from public, anon, authenticated;
grant select (
  id,
  device_user_id,
  owner_id,
  name,
  pair_code,
  pair_code_expires_at,
  last_seen_at,
  created_at
) on table public.robots to authenticated;
-- Rename is the only client write. Pairing, last_seen_at, and ownership
-- change only inside the security-definer functions below.
grant update (name) on table public.robots to authenticated;
grant delete on table public.robots to authenticated;
grant all on table public.robots to service_role;

create policy robots_select_participant
on public.robots
for select
to authenticated
using (
  owner_id = (select auth.uid())
  or device_user_id = (select auth.uid())
);

create policy robots_update_owner
on public.robots
for update
to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

create policy robots_delete_owner
on public.robots
for delete
to authenticated
using (owner_id = (select auth.uid()));

-- No insert policy. Phones create rows only through register_device().

create table public.waitlist (
  id uuid primary key default gen_random_uuid(),
  email extensions.citext not null,
  created_at timestamptz not null default now(),
  source text,
  constraint waitlist_email_unique unique (email),
  constraint waitlist_email_shape check (
    email::text ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
  ),
  constraint waitlist_source_len check (
    source is null
    or (
      char_length(source) between 1 and 64
      and source = btrim(source)
      and source !~ '[[:cntrl:]]'
    )
  )
);

comment on table public.waitlist is
  'Landing-page emails. No Data API access. The Phase 2 route handler inserts with the service role key. citext makes the unique check case-insensitive.';

alter table public.waitlist enable row level security;

-- No policies on purpose. anon and authenticated have no grants either.
-- The Supabase linter may warn that RLS is enabled with no policy. That
-- warning is expected. Do not "fix" it with a public insert or select policy.
revoke all on table public.waitlist from public, anon, authenticated;
grant all on table public.waitlist to service_role;

create or replace function public.register_device(p_name text default null)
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
begin
  if v_uid is null then
    raise exception 'not authenticated'
      using errcode = '28000';
  end if;

  -- Stored only on the first call, so an operator rename survives the
  -- phone's next poll. Invalid names are ignored once the row exists.
  v_name := nullif(pg_catalog.btrim(p_name), '');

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
          name,
          pair_code,
          pair_code_expires_at,
          last_seen_at
        ) values (
          v_uid,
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

comment on function public.register_device(text) is
  'Idempotent per auth.uid(). Returns (robot_id, pair_code, paired). Pair codes last 15 minutes and are regenerated after expiry. The name argument is written only when the row is created.';

create or replace function public.claim_robot(p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_user_anon boolean;
  v_code text;
  v_robot public.robots;
begin
  if v_uid is null then
    raise exception 'not authenticated'
      using errcode = '28000';
  end if;

  select u.is_anonymous
    into v_user_anon
  from auth.users as u
  where u.id = v_uid;

  if not found then
    raise exception 'not authenticated'
      using errcode = '28000';
  end if;

  -- Either signal is enough. A phone is an anonymous auth user, and those
  -- sessions still use the authenticated role, so RLS role checks cannot
  -- tell them from an operator.
  if v_user_anon
     or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false)
  then
    raise exception 'anonymous users cannot claim a robot'
      using errcode = '42501';
  end if;

  v_code := pg_catalog.upper(pg_catalog.btrim(p_code));

  if v_code is null
     or v_code !~ '^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$'
  then
    raise exception 'invalid pairing code'
      using errcode = '22023';
  end if;

  select *
    into v_robot
  from public.robots
  where pair_code = v_code
  for update;

  if not found then
    raise exception 'invalid pairing code'
      using errcode = '22023';
  end if;

  if v_robot.owner_id is not null then
    raise exception 'robot is already paired'
      using errcode = '42501';
  end if;

  if v_robot.pair_code_expires_at is null
     or v_robot.pair_code_expires_at <= pg_catalog.now()
  then
    raise exception 'pairing code expired'
      using errcode = '22023';
  end if;

  update public.robots
    set owner_id = v_uid,
        pair_code = null,
        pair_code_expires_at = null
    where id = v_robot.id;

  return v_robot.id;
end;
$$;

comment on function public.claim_robot(text) is
  'Sets owner_id for the robot with this pairing code and clears the code. Rejects anonymous users, unknown codes, and expired codes.';

-- Default privileges on a Supabase project also grant execute to anon.
revoke all on function public.register_device(text) from public, anon, authenticated, service_role;
revoke all on function public.claim_robot(text) from public, anon, authenticated, service_role;
grant execute on function public.register_device(text) to authenticated;
grant execute on function public.claim_robot(text) to authenticated;

-- Private channels. "Allow public access" must be OFF in Realtime settings,
-- and clients must subscribe with private: true. Otherwise these policies
-- are not applied.
--
-- Topic is exactly `robot:<robots.id>`. Broadcast carries the WebRTC
-- signals. Presence carries online state. postgres_changes is not granted
-- here; a listener on the same private channel still only receives robot
-- rows that robots' own SELECT policy allows.

create policy "robot participants can receive broadcast and presence"
on realtime.messages
for select
to authenticated
using (
  realtime.messages.extension in ('broadcast', 'presence')
  and exists (
    select 1
    from public.robots as r
    where r.id = private.robot_id_from_realtime_topic()
      and (
        r.owner_id = (select auth.uid())
        or r.device_user_id = (select auth.uid())
      )
  )
);

create policy "robot participants can send broadcast and presence"
on realtime.messages
for insert
to authenticated
with check (
  realtime.messages.extension in ('broadcast', 'presence')
  and exists (
    select 1
    from public.robots as r
    where r.id = private.robot_id_from_realtime_topic()
      and (
        r.owner_id = (select auth.uid())
        or r.device_user_id = (select auth.uid())
      )
  )
);

-- Optional alternative to the phone polling register_device() every 5s.
-- Skipped when the publication is absent (plain Postgres, not Supabase).
do $$
begin
  if exists (
    select 1
    from pg_catalog.pg_publication
    where pubname = 'supabase_realtime'
  ) and not exists (
    select 1
    from pg_catalog.pg_publication_rel as pr
    join pg_catalog.pg_class as c on c.oid = pr.prrelid
    join pg_catalog.pg_namespace as n on n.oid = c.relnamespace
    where pr.prpubid = (
      select oid
      from pg_catalog.pg_publication
      where pubname = 'supabase_realtime'
    )
      and n.nspname = 'public'
      and c.relname = 'robots'
  ) then
    alter publication supabase_realtime add table public.robots;
  end if;
end
$$;
