# Kevin the Rover

An old phone on wheels. The phone is the robot's brain (camera, microphone, speaker, GPS, sensors, LTE). A small board drives the motors over Bluetooth. An operator drives a fleet from a browser.

The flagship story: a low-cost robot named Kevin drives 5 km through fields from one Slovak village to the next, while the internet watches.

## Where things are

- `supabase/` is the database: robots, waitlist, pairing, private Realtime channels.
- `web/` is the Next.js site: landing page, waitlist, login, robot list, and `GET /api/ice`.
- Setup for both is in [docs/setup.md](docs/setup.md).

The Android app, mission-control driving, and the motor-board firmware come in later phases.

```bash
cd web
cp .env.example .env.local
npm install
npm run dev
```
