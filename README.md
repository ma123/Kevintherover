<p align="center">
  <img src="docs/images/kevin-hero.svg" alt="Kevin the Rover: an old phone with a mint smiling face on a 3D-printed body with four toy wheels, driving across fields towards the next village, 3.9 km away." width="100%" />
</p>

# Kevin the Rover

**Turn an old Android phone into a private security camera, or give it wheels and drive it from a browser.**

Kevin is an old phone that grew wheels. He is going to drive 3.9 km of Slovak fields to the next village, and the internet can watch. Underneath the story is a small, open platform that does two jobs with the same app:

- **Old Android phone → security camera.** Leave the phone on a shelf, plugged in. Watch the live picture and talk through it from any browser, from anywhere. Video goes phone-to-browser over an encrypted WebRTC call. When something moves, a 10-second clip goes to your own Supabase project for a week. No monthly fee, no app on the viewing side.
- **Old Android phone → mobile robot.** Put the same phone on a cheap body with an Arduino Nano and four gearmotors. Drive it from the browser over Wi-Fi or LTE, with GPS on a map, two-way audio, and a stop that works even when the connection does not.

<p align="center">
  <img src="docs/images/two-modes.svg" alt="Left: an old phone on a shelf streams a live picture to a laptop browser as a security camera. Right: the same phone on a small four-wheeled body is driven from the browser." width="100%" />
</p>

[Website](https://www.kevintherover.com) · [Build guides](https://www.kevintherover.com/articles) · [Calculators](https://www.kevintherover.com/tools) · [Instructables](https://www.instructables.com/Kevin-the-Rover-Turn-an-Old-Phone-Into-an-LTE-Cont) · [YouTube](https://www.youtube.com/@kevintherover) · [TikTok](https://www.tiktok.com/@kevintherover) · [Instagram](https://www.instagram.com/kevintherover)

---

## Contents

- [What it does](#what-it-does)
- [How it works](#how-it-works)
- [What is in this repository](#what-is-in-this-repository)
- [What you need](#what-you-need)
- [Try it in five minutes, without a phone](#try-it-in-five-minutes-without-a-phone)
- [Full setup, step by step](#full-setup-step-by-step)
  - [1. Supabase: database](#1-supabase-database)
  - [2. Supabase: Auth](#2-supabase-auth)
  - [3. Supabase: Realtime](#3-supabase-realtime)
  - [4. Cloudflare: TURN relay](#4-cloudflare-turn-relay)
  - [5. The web app (Next.js)](#5-the-web-app-nextjs)
  - [6. The Android app](#6-the-android-app)
  - [7. The motor board (rover only)](#7-the-motor-board-rover-only)
- [Every URL, and where it goes](#every-url-and-where-it-goes)
- [Secrets: what is public and what is not](#secrets-what-is-public-and-what-is-not)
- [Troubleshooting](#troubleshooting)
- [Development](#development)
- [License](#license)

## What it does

**As a security camera**

- Live picture from the phone's back or front camera, 320×240 (about 90 MB an hour) or 720p, switchable while you watch.
- Two-way audio: hear the room, hold a button to talk through the phone's speaker.
- Private by design: only the account that claimed the phone with its pairing code can open it, one viewer at a time.
- Works on Wi-Fi or a SIM, from any network, through a TURN relay when a network is strict. No ports to open on your router.
- Standby after 10 minutes with nobody watching; wakes when you open it.

- In camera mode, motion detection all the time, also during a live view, with each event listed in mission control. The app can also record a 10-second clip per event (2 s before, 8 s after, up to 640×480, about 750 kB), stored privately in your Supabase project for a week and playable in mission control; clips are switched off for now (`CLIPS_ENABLED` in `RobotRuntime`).

- Optional e-mail when something moves and nobody is watching live, at most one every 10 minutes per camera, switched on in the Motion panel.
- Tamper events: the phone notices when its lens is covered (the picture goes dark and flat) or when it is turned away from where it was set up, records a clip, and can e-mail you through a separate switch.
- Health e-mails: a camera that goes quiet for 5 minutes, comes back, or runs off the charger for 2 minutes is reported to its owner (a heartbeat every minute, checked every 2 minutes by a scheduled job in Supabase).

It is not a full recorder: no continuous recording, no push notifications yet, no night vision. The guide [Old Android phone as a security camera](https://www.kevintherover.com/articles/old-android-phone-security-camera) explains the trade-offs.

**As a rover**

- Drive with keyboard (WASD, Shift boost, Space stop, Esc stop all), on-screen stick, or a gamepad.
- Skid steering for four motors through two L9110S drivers on an Arduino Nano, linked to the phone over Bluetooth LE (HM-10).
- Auto: tap points on the map and Kevin drives through them by GPS and the phone's gyroscope, up to 300 m, or drives straight ahead for 5 to 20 seconds. Any touch of the controls takes over. It does not see obstacles yet.
- Three layers of failsafe: the browser stops on release or hidden tab, the phone stops after 500 ms without commands, the board after 400 ms.
- Telemetry about once a second: GPS, heading, tilt, bumps, phone battery and heat, network, motor-pack voltage.
- Trips are logged on the phone and uploaded afterwards, with route, speed, and voltage charts. A trip can be made public.
- The phone keeps its own logs (events, crashes, 10 samples a second while driving): tap Share logs on its screen, or download them in mission control under Settings.
- An animated face on the phone screen that reacts to what is happening.

## How it works

<p align="center">
  <img src="docs/images/robot-architecture.svg" alt="The browser and the phone meet through the site, then talk directly over WebRTC with video, audio, control, and telemetry. The phone talks to the motor board over Bluetooth LE." width="90%" />
</p>

| Piece | Job | Tech |
| --- | --- | --- |
| **Phone** (`android/`) | Camera, microphone, speaker, GPS, sensors, mobile data. Answers the operator's call. Talks to the motor board. | Kotlin, Jetpack Compose, WebRTC, Supabase |
| **Web app** (`web/`) | Landing page, guides, sign-in, mission control, ICE/TURN credentials. | Next.js 16, React 19, Tailwind 4 |
| **Database and signaling** (`supabase/`) | Robots, pairing codes, trips. Private Realtime channel per robot for WebRTC signaling and presence. | Supabase Postgres, Auth, Realtime |
| **TURN relay** | Carries the call when a phone is on LTE behind carrier NAT. | Cloudflare Realtime TURN |
| **Motor board** (`firmware/`) | Turns the wheels. Understands `D <left> <right>`, `S`, and reports `B <millivolts>`. | Arduino Nano + HM-10 + 2× L9110S |

The site never sees the video. It handles sign-in and introduces the two sides; media flows phone ↔ browser, or through the TURN relay as encrypted packets.

<p align="center">
  <img src="docs/images/camera-stream-path.svg" alt="A cloud camera sends every frame through company servers. This project only uses the site for the handshake; video goes directly between the phone and the browser." width="80%" />
</p>

## What is in this repository

```text
android/                 Phone app (camera, call, face, Bluetooth link to the board)
firmware/arduino-hm10/   Arduino Nano sketch: HM-10 serial, 4 motor channels, 400 ms watchdog
supabase/migrations/     Database schema, RLS policies, pairing and trip functions
supabase/tests/          SQL tests for privileges and pairing (plain Postgres, no CLI)
web/                     Next.js site: landing page, guides, tools, login, mission control, /api/ice
docs/setup.md            The long, detailed setup reference
docs/protocol.md         Signaling, WebRTC data channel, telemetry, and motor-board contract
docs/images/             Illustrations used in this README
```

## What you need

**Accounts** (all have free tiers that are enough to start):

| Service | Needed for | Required? |
| --- | --- | --- |
| [Supabase](https://supabase.com) | Database, sign-in, realtime signaling | Yes |
| [Cloudflare](https://dash.cloudflare.com) Realtime TURN | Calls over LTE and strict networks | Yes for LTE; optional on the same Wi-Fi |
| [Vercel](https://vercel.com) (or any Node host) | Hosting the web app | Yes, once you leave your own computer |
| Google Cloud OAuth client | "Sign in with Google" | Optional (email magic link works without it) |
| [Brevo](https://www.brevo.com) | Newsletter form on the landing page | Optional |
| Discord webhook | Sign-in and signup alerts | Optional |

**Tools**

- Node.js **22.6 or newer** and npm (the tests use Node's built-in TypeScript support).
- Android Studio (or the Android SDK and JDK 17) to build the phone app.
- An Android phone or tablet with **Android 8.0 or newer**.
- Optional: [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started) (and Docker for a local stack), Arduino IDE or `arduino-cli` for the rover.

**Hardware for the rover only** (about €60 if the phone is free): Arduino Nano (ATmega328P), HM-10 Bluetooth LE module, two L9110S motor drivers, four TT gearmotors with wheels, a separate motor battery pack, a fuse, a switch, and a chassis. The [parts list tool](https://www.kevintherover.com/tools/phone-robot-parts-list) has the full list.

## Try it in five minutes, without a phone

With a Supabase project set up (steps 1–3 below), you can try mission control with a browser tab pretending to be the phone:

```bash
cd web
cp .env.example .env.local   # fill in the three Supabase values
npm install
npm run dev
```

1. Open `http://localhost:3000/login`, sign in, and stay on `/app`.
2. In the same browser, open `http://localhost:3000/dev/robot` (dev server only). Allow the camera. It shows a 6-character pairing code.
3. In `/app`, click **Add robot** and type the code.
4. Click the robot. Your webcam is now "Kevin's" camera. Drive with WASD, hold T to talk.

## Full setup, step by step

Follow the steps in order. Each ends with a check. The long-form reference with every detail is [docs/setup.md](docs/setup.md).

> **Security camera only?** Do steps 1 to 6 and skip step 7. No Arduino, no motors.

### 1. Supabase: database

1. Create a project at [supabase.com/dashboard](https://supabase.com/dashboard) and wait until the database is ready.
2. Open **Project Settings → API**. Keep the page open: you need the **Project URL**, the **anon** (or publishable) key, and the **service_role** (or secret) key.
3. Apply every file in `supabase/migrations/`, in name order. Either:
   - **CLI** (from the repo root):
     ```bash
     supabase link --project-ref <project-ref>
     supabase db push
     ```
     `<project-ref>` is the id in `https://<project-ref>.supabase.co`.
   - **SQL editor**: Dashboard → SQL → New query → paste each file in order → Run.

   Use one method, not both.

**Check:** Table Editor shows `robots`, `waitlist`, `trips`, `trip_points`, and `breakdown_guesses`, all with RLS on. Database → Functions lists `register_device` and `claim_robot`.

### 2. Supabase: Auth

In **Authentication → Sign In / Providers**:

| Setting | Value | Why |
| --- | --- | --- |
| **Anonymous sign-ins** | **On** | Every phone signs in once as an anonymous user. |
| **CAPTCHA** | **Off** | The phone cannot solve a browser challenge. |
| **Email** provider | On | Operators sign in with a magic link. Passwords can stay off. |
| **Google** provider | Optional | See below. |

In **Authentication → URL Configuration**:

| Field | Value |
| --- | --- |
| **Site URL** | `http://localhost:3000` while developing; your production origin (e.g. `https://kevin.example.com`) once deployed |
| **Redirect URLs** | `http://localhost:3000/auth/callback` and `https://<your-production-host>/auth/callback` |

Keep the JWT (access token) expiry around **3600 seconds**, the default, in the project's JWT settings. Realtime access is cached until the token refreshes, so a long expiry keeps a removed operator connected longer.

**Google (optional).** In Google Cloud Console create an OAuth client of type *Web application*. Its **Authorized redirect URI** is the Supabase callback, not your site:

```text
https://<project-ref>.supabase.co/auth/v1/callback
```

Paste the client id and secret into the Supabase Google provider form.

**Check:** Authentication → Providers shows Anonymous and Email enabled.

### 3. Supabase: Realtime

Open **Realtime → Settings** and turn **Allow public access** **off**.

This is the switch that makes the channel policies real. While it is on, anyone with the anon key could join any robot's channel. While it is off, only that robot's phone and its owner can join `robot:<id>`. There is no config file for this; it is a dashboard setting.

**Check:** the setting shows private-only channels.

### 4. Cloudflare: TURN relay

A phone on LTE sits behind carrier-grade NAT, and WebRTC will not connect without a relay.

1. In the Cloudflare dashboard open **Realtime → TURN** and create a TURN key.
2. Copy the **key id** into `CLOUDFLARE_TURN_KEY_ID` and the **API token** into `CLOUDFLARE_TURN_API_TOKEN` (next step).

The token stays on the server. `GET /api/ice` exchanges it for short-lived (24 h) credentials that the browser and the phone receive. Without these two variables the app falls back to STUN only, which works on most home Wi-Fi but not on LTE.

**Check:** after step 5, a signed-in `GET /api/ice` returns `turn:` URLs, not only `stun:`.

### 5. The web app (Next.js)

**Environment variables.** Copy `web/.env.example` to `web/.env.local` for local development, and set the same names on your host for production:

| Variable | Secret? | Value |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | no | Supabase → Project Settings → API → Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | no | anon or `sb_publishable_…` key |
| `SUPABASE_SERVICE_ROLE_KEY` | **yes** | service_role or secret key. Used by server routes (newsletter, guesses). |
| `NEXT_PUBLIC_SITE_URL` | no | Your public origin, e.g. `https://kevin.example.com`. On Vercel it may stay empty. |
| `CLOUDFLARE_TURN_KEY_ID` | **yes** | From step 4 |
| `CLOUDFLARE_TURN_API_TOKEN` | **yes** | From step 4 |
| `BREVO_API_KEY`, `BREVO_SENDER_EMAIL` | **yes** | Optional newsletter; see [setup.md §6](docs/setup.md#6-vercel-environment-variables) |
| `DISCORD_WEBHOOK_URL` | **yes** | Optional sign-in alerts |

Never add `NEXT_PUBLIC_` to a secret: that prefix ships the value to every browser.

**Run locally**

```bash
cd web
npm install
npm run dev        # http://localhost:3000
```

**Deploy to Vercel**

1. Import the repository and set **Root Directory** to `web` (framework: Next.js).
2. Add the environment variables above. `NEXT_PUBLIC_*` values are baked in at build time: set them before the first deploy, and redeploy after changing them.
3. Back in Supabase (step 2), set **Site URL** to the production origin and add `https://<host>/auth/callback` to **Redirect URLs**.

Any other Node host works too: `npm run build && npm start` inside `web/`.

**Check:** open `/login`, request a magic link, and land on `/app` (mission control).

### 6. The Android app

1. Create the build settings file:
   ```bash
   cd android
   cp local.properties.example local.properties
   ```
2. Fill it in:

   | Key | Value |
   | --- | --- |
   | `sdk.dir` | Your Android SDK path (Android Studio writes it) |
   | `SUPABASE_URL` | Same as `NEXT_PUBLIC_SUPABASE_URL` |
   | `SUPABASE_ANON_KEY` | Same as `NEXT_PUBLIC_SUPABASE_ANON_KEY` |
   | `WEB_BASE_URL` | Where the web app runs, used for `/api/ice`. Production: `https://<your-host>`. Local test: your computer's LAN address, e.g. `http://192.168.1.20:3000` (a phone cannot reach `localhost` on your computer). |

   Debug builds allow `http://`; release builds require `https://`. Never put the service role key or the Cloudflare token in this file: it is baked into the APK.

3. Build and install (or open `android/` in Android Studio and press Run):
   ```bash
   ./gradlew assembleDebug
   adb install app/build/outputs/apk/debug/app-debug.apk
   ```
4. On the phone, grant camera, microphone, notifications, location, and nearby devices (Bluetooth), and allow the app to **ignore battery optimisation**.
5. The phone shows a 6-character code. In mission control (`/app`) click **Add robot** and type it. Codes expire after 15 minutes and a new one appears automatically.

**Check:** the phone switches from the code to Kevin's face, mission control shows it online, and clicking it opens the live picture.

**Using it as a security camera:** plug the phone in, put it in a clamp or stand with air around it, dim the screen, and leave the app's notification alone. The [setup checklist](https://www.kevintherover.com/articles/set-up-an-old-phone-as-a-camera) covers placement, heat, and battery safety.

### 7. The motor board (rover only)

<p align="center">
  <img src="docs/images/motor-board-wiring.svg" alt="Wiring: HM-10 TX to Nano D2, Nano D4 through a 1k/2k divider to HM-10 RX, left L9110S on D5 D6 D3 D7, right L9110S on D9 D10 D11 D8, motor pack through a fuse and switch to both drivers, optional 30k/10k divider to A0." width="80%" />
</p>

| Nano pin | Connects to |
| --- | --- |
| D2 | HM-10 TX |
| D4 | HM-10 RX through 1 kΩ, with 2 kΩ from that joint to GND |
| D5, D6 / D3, D7 | L9110S #1 (left front / left rear) |
| D9, D10 / D11, D8 | L9110S #2 (right front / right rear) |
| A0 | Optional: motor pack through 30 kΩ, 10 kΩ to GND (then set `BATTERY_DIVIDER_FITTED` to 1) |
| GND | Common ground with the HM-10 and both drivers |

1. Set the HM-10 to **9600 baud** (most ship that way).
2. Power the drivers from a **separate** motor pack (2.5–12 V for L9110S) through a fuse and a reachable switch. Never power the phone from it.
3. Upload `firmware/arduino-hm10/arduino-hm10.ino` with board *Arduino Nano*, processor *ATmega328P* (clones often need *ATmega328P (Old Bootloader)*), or:
   ```bash
   arduino-cli compile --fqbn arduino:avr:nano:cpu=atmega328old firmware/arduino-hm10
   arduino-cli upload -p /dev/ttyUSB0 --fqbn arduino:avr:nano:cpu=atmega328old firmware/arduino-hm10
   ```
4. Mount the phone upright in portrait with the back camera facing forward.

**Check, wheels in the air:** drive gently from mission control, then let go, hide the tab, and switch the board off. Every one must stop the wheels within half a second.

<p align="center">
  <img src="docs/images/failsafe-layers.svg" alt="Three layers of stop: the browser asks for stop, the phone stops after 500 ms of silence, the board coasts after 400 ms of silence." width="80%" />
</p>

## Every URL, and where it goes

Most "it does not work" reports are a URL in the wrong place. All of them in one table:

| Where | Setting | Local development | Production |
| --- | --- | --- | --- |
| Supabase → Auth → URL Configuration | Site URL | `http://localhost:3000` | `https://<your-host>` |
| Supabase → Auth → URL Configuration | Redirect URLs | `http://localhost:3000/auth/callback` | `https://<your-host>/auth/callback` |
| Google Cloud → OAuth client | Authorized redirect URI | `http://127.0.0.1:54321/auth/v1/callback` (local Supabase only) | `https://<project-ref>.supabase.co/auth/v1/callback` |
| `web/.env.local` / Vercel | `NEXT_PUBLIC_SUPABASE_URL` | `https://<project-ref>.supabase.co` | same |
| `web/.env.local` / Vercel | `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` | `https://<your-host>` |
| `android/local.properties` | `SUPABASE_URL` | `https://<project-ref>.supabase.co` | same |
| `android/local.properties` | `WEB_BASE_URL` | `http://<your-LAN-IP>:3000` | `https://<your-host>` |

After you change `local.properties`, rebuild the app. After you change a `NEXT_PUBLIC_*` value, rebuild or redeploy the site.

## Secrets: what is public and what is not

| Value | Where it may live |
| --- | --- |
| Supabase URL, anon / publishable key | Browser, Android app. Public by design; row-level security limits it. |
| Supabase service role / secret key | Server env only (`web/.env.local`, Vercel). Bypasses RLS. |
| Cloudflare TURN API token | Server env only. |
| Brevo API key, Discord webhook | Server env only. |
| Google OAuth client secret | Supabase dashboard only. |

`.env*` (except `.env.example`) and `android/local.properties` are gitignored. If a server secret ever leaks, rotate it in the provider's dashboard.

## Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Phone never shows a code | Anonymous sign-ins off, or CAPTCHA on | Step 2 |
| Code typed, "invalid or expired" | Code older than 15 minutes | Use the new code on the phone |
| Magic link opens but you are not signed in | Redirect URL missing, or link opened in another browser | Add `/auth/callback` URL; open the link in the browser that asked for it |
| Robot online, picture never appears | No TURN on LTE, VPN, or camera permission denied | Step 4; turn off the VPN; grant the permission |
| Works on Wi-Fi, not on LTE | TURN variables missing on the web host | Step 4, then redeploy |
| Phone cannot reach `/api/ice` locally | `WEB_BASE_URL` set to `localhost` | Use the computer's LAN IP |
| Picture fine, wheels do nothing | Motor switch off, flat pack, or HM-10 not at 9600 baud | Step 7 |
| Upload to the Nano fails | Wrong port or old bootloader | Pick the right port; try *Old Bootloader* |

More: [no picture? troubleshooting the call](https://www.kevintherover.com/articles/no-picture-video-call-troubleshooting) and [phone robot troubleshooting](https://www.kevintherover.com/articles/phone-robot-troubleshooting).

## Development

```bash
cd web
npm test            # unit tests (Node 22.6+)
npm run typecheck
npm run lint
npm run build

supabase/tests/run.sh   # SQL privilege and pairing tests on a throwaway local Postgres
```

For a fully local backend: `supabase start` then `supabase db reset` (needs Docker). Magic-link emails then appear in the local Inbucket inbox that `supabase start` prints.

The wire protocol (signaling messages, data-channel commands, telemetry fields, the motor-board lines) is in [docs/protocol.md](docs/protocol.md). The detailed setup reference is [docs/setup.md](docs/setup.md).

## License

Kevin the Rover is source-available under the [PolyForm Noncommercial License 1.0.0](LICENSE.md).

In short, and not as legal advice: you may use, copy, modify, and share it for any **noncommercial** purpose, including personal projects, hobby builds, study, research, and use by charities, schools, and public institutions. Turning your own old phone into a camera or a rover is exactly what it is for. Selling it, selling products or services built on it, or other commercial use is not covered by this license. Keep the `Required Notice` line from `LICENSE.md` with any copy you share.

For commercial licensing, write to kevintherover@gmail.com.

Third-party dependencies (npm and Gradle packages, the Gradle wrapper) keep their own licenses.
