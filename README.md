# Kevin the Rover

<img src="docs/kevin.png" alt="Kevin's face on a mint screen: two eyes, a smile, and a crack in the corner." width="280" />

An old phone on wheels.  The phone is the robot's brain (camera, microphone, speaker, GPS, sensors, LTE). A small board drives the motors over Bluetooth. An operator drives a fleet from a browser.

The flagship story: a low-cost robot named Kevin drives 3.9 km through fields from one Slovak village to the next, while the internet watches.

- [YouTube](https://www.youtube.com/@kevintherover)
- [TikTok](https://www.tiktok.com/@kevintherover)
- [Instagram](https://www.instagram.com/kevintherover)

## Where things are

- `supabase/` is the database: robots, waitlist, pairing, private Realtime channels.
- `web/` is the Next.js site: landing page, newsletter (Brevo), login, mission control, and `GET /api/ice`.
- `android/` is the phone app: pairing, the face, the call, and the Bluetooth link to the motor board.
- `firmware/arduino-hm10/` is the Arduino Nano sketch: HM-10, the motor driver, and the 400 ms watchdog.
- [docs/protocol.md](docs/protocol.md) is the signaling, WebRTC, and motor-board contract.
- Setup is in [docs/setup.md](docs/setup.md).

`/dev/robot` (dev server only) pretends to be the phone so mission control can be tried without a handset.

```bash
cd web
cp .env.example .env.local
npm install
npm run dev
```
