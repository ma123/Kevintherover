-- "Where will Kevin break down?" on /tools/where-will-kevin-break-down.
-- One row per browser. The voter id is a random value from a cookie, not an
-- IP address or an account, so the table holds nothing about the person.

create table public.breakdown_guesses (
  voter_id uuid primary key,
  km numeric(2, 1) not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint breakdown_guesses_km_on_route check (km >= 0 and km <= 3.9)
);

comment on table public.breakdown_guesses is
  'Public game: the kilometre where people think Kevin breaks down. Written and read only by the route handler with the service role key.';

alter table public.breakdown_guesses enable row level security;

-- No policies on purpose, like public.waitlist. The route handler aggregates
-- the counts, so voter ids never leave the server.
revoke all on table public.breakdown_guesses from public, anon, authenticated;
grant all on table public.breakdown_guesses to service_role;
