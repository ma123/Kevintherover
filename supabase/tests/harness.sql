-- Stand-in for the Supabase roles and schemas the migration expects.
-- Not applied to the hosted project. supabase/tests/run.sh loads it into a
-- throwaway database, then applies the migration.

create schema if not exists extensions;
create schema if not exists auth;
create schema if not exists realtime;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin bypassrls;
  end if;
end
$$;

create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  is_anonymous boolean not null default false
);

create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;

create or replace function auth.jwt()
returns jsonb
language sql
stable
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claims', true), '')::jsonb,
    '{}'::jsonb
  );
$$;

create or replace function realtime.topic()
returns text
language sql
stable
as $$
  select nullif(current_setting('realtime.topic', true), '');
$$;

-- Realtime checks policies by reading and inserting as the caller.
-- The hosted project already grants schema usage and these table grants.
grant usage on schema realtime to anon, authenticated;
create table realtime.messages (
  id bigserial primary key,
  extension text
);

alter table realtime.messages enable row level security;

grant select, insert on realtime.messages to anon, authenticated;
grant usage, select on sequence realtime.messages_id_seq to anon, authenticated;

-- Present on every hosted project. The migration adds public.robots to it.
create publication supabase_realtime;
