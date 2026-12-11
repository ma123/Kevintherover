-- The newsletter's own double opt-in: an address is on the list once its owner clicked
-- the link in the confirmation e-mail the site sent. Until then confirmed_at is null.
-- Rows from before this change were signed up through Brevo's own opt-in and stay
-- unconfirmed here.

alter table public.waitlist add column confirmed_at timestamptz;

comment on column public.waitlist.confirmed_at is
  'When the owner of the address clicked the confirmation link. Null until then.';
