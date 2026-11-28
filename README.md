# Kevin the Rover

An old phone on wheels. The phone is the robot's brain (camera, microphone, speaker, GPS, sensors, LTE). A small board drives the motors over Bluetooth. An operator drives a fleet from a browser.

The flagship story: a low-cost robot named Kevin drives 5 km through fields from one Slovak village to the next, while the internet watches.

## Phase 1

The Supabase database is in place: robots, the waitlist, pairing functions, and private Realtime channels.

Setup is in [docs/setup.md](docs/setup.md). The migration is `supabase/migrations/20261128180000_phase1_robots_and_waitlist.sql`.

Later phases add the Next.js mission control, the Android app, and the motor-board firmware. They are not in this tree yet.
