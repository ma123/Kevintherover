# Setup

Phase 1 is the Supabase project: the database, Auth, and private Realtime channels. The Next.js app in `web/` is the landing page, sign-in, and mission control. The wire protocol is [protocol.md](protocol.md). The Android app is section 11. The Arduino Nano firmware is section 12. Section 6 lists the environment variables, and section 9 says how to run and deploy the site.

Apply the migration once. Then work through the dashboard settings. The local CLI file `supabase/config.toml` does not change the hosted project.

## 1. Create the project

1. Create a project at [supabase.com/dashboard](https://supabase.com/dashboard).
2. Wait until the database is ready.
3. Open **Project Settings → API** and keep the page open. You will copy the project URL, the anon key, and the service role key into Vercel in step 6. The service role key bypasses row-level security. It stays on the server. It does not go in the browser, the Android app, or git.

## 2. Apply the migration

The files are in `supabase/migrations/`, applied in name order:

- `20261128180000_phase1_robots_and_waitlist.sql`: robots, waitlist, pairing, Realtime.
- `20261207120000_trips.sql`: trips (section 13).
- `20261207200000_breakdown_guesses.sql`: the public "where will he break down?" guesses.
- `20261209100000_robot_device_key.sql`: a robot keeps its identity when its phone loses its session (see `register_device` below).

Use one of these, not both, or the second run will fail because the tables already exist.

**SQL editor.** Dashboard → **SQL** → New query → paste each file, in order → Run.

**CLI.** Install the [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started), then from the repo root:

```bash
supabase link --project-ref <project-ref>
supabase db push
```

`<project-ref>` is the id in the project URL, `https://<project-ref>.supabase.co`.

If you already pasted the file in the SQL editor and later want the CLI to know, mark that version applied before pushing:

```bash
supabase migration repair --status applied 20261128180000
```

What the migration installs:

- `public.robots` — one row per phone. `device_user_id` is the phone's anonymous Auth user. `owner_id` is the operator, and it stays null until someone claims the robot. The operator can rename (`name` only) and delete. Nobody inserts rows directly.
- `public.waitlist` — email and an optional source. Case-insensitive unique email. No Data API access at all. The Phase 2 route handler inserts with the service role key.
- `register_device(p_name text, p_device_key text)` — called by the phone. Idempotent per signed-in user. Returns `robot_id`, `pair_code`, and `paired`. The name is saved only the first time, so a rename in mission control survives the phone's next poll. A blank name becomes `Kevin`. `p_device_key` is a random key the phone keeps outside its session (64 lowercase hex characters); the robot stores its sha256. If the phone loses its session and signs in as a new anonymous user, the same key moves its robot (owner, name, trips) to that user, so it does not need pairing again.
- `claim_robot(p_code text)` — called by the operator. Sets `owner_id` and clears the code. Anonymous users are rejected.
- Realtime policies so only that robot's phone and its owner can join `robot:<robot uuid>`.

Pair codes are six characters from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (no I, O, 0, or 1), last 15 minutes, and are replaced when the phone calls `register_device()` after they expire. Claiming deletes the code, so it cannot be reused.

Deleting a robot removes the row and its key hash. The phone's next `register_device()` creates a new unpaired robot and a new code. Deleting the operator's Auth user clears `owner_id`; the next poll mints a new code.

The Supabase database linter may warn that `waitlist` has row-level security and no policy. That is the lock. Do not add a policy to silence it. `anon` and `authenticated` also have no grants on that table.

`robots` is added to the `supabase_realtime` publication with replica identity full. The phone can listen for claim, rename, and delete on its own row instead of only polling. Row-level security still applies to those events. WebRTC signaling does not use this publication. Signaling is broadcast on the private channel, described in the next step.

## 3. Auth

### Anonymous sign-ins

**Authentication → Sign In / Providers → Anonymous** → enable.

Each phone signs in once, with no email, and keeps that session. That user is still the Postgres role `authenticated`. The migration treats a user as a phone when `auth.users.is_anonymous` is true or the JWT claim `is_anonymous` is true, and `claim_robot` refuses them. Phase 2 also keeps those sessions out of `/app`.

Leave CAPTCHA off for anonymous sign-ins. The phone cannot complete a browser challenge. Supabase already limits anonymous sign-ins to 30 per hour per IP address (`auth.rate_limit.anonymous_users` in `supabase/config.toml` for local; the same control is in the hosted Auth rate limits). A robot signs in once and reuses the session, so the limit only matters when you reinstall the app over and over from one network.

### Email magic link

**Authentication → Sign In / Providers → Email** → enable email provider.

Operators sign in with a magic link. Password login can stay disabled.

### URL configuration

**Authentication → URL Configuration.**

- **Site URL:** the origin operators use. `http://localhost:3000` while you are on your machine. The production Vercel origin, such as `https://kevin.example.com`, when you deploy in Phase 2.
- **Redirect URLs.** Add each callback exactly. Magic link and Google both return here, and Phase 2 exchanges the code for a session:

  - `http://localhost:3000/auth/callback`
  - `https://<your-production-host>/auth/callback`

  Preview deployments on Vercel use a different host every time. Add one only if you need those logins to succeed, for example `https://*-<team>.vercel.app/auth/callback`.

### Google

**Authentication → Sign In / Providers → Google** → enable.

In Google Cloud Console, create an OAuth client (Web application). Under **Authorized redirect URIs** add the Supabase callback, not the Next.js app:

```text
https://<project-ref>.supabase.co/auth/v1/callback
```

Paste the client id and client secret into the Supabase Google provider form. The secret stays in the dashboard. Do not commit it.

For local `supabase start`, the Google callback is `http://127.0.0.1:54321/auth/v1/callback`. The commented block in `supabase/config.toml` shows the keys. Export `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET` in the shell before starting. Leave the block commented until you want Google locally.

## 4. Realtime

This setting is the one that makes the policies real.

Open **Realtime** settings in the dashboard ([the settings reference](https://supabase.com/docs/guides/realtime/settings)) and turn **Allow public access** off.

While it is on, anyone who has the anon key can subscribe to any channel and the policies are skipped. While it is off, every join is checked against `realtime.messages`, and a client that does not set `private: true` is rejected with `PrivateOnly`.

There is no `config.toml` key for this. It is a hosted project setting only. Changing it disconnects current Realtime clients.

The migration allows two things on the topic `robot:<robot uuid>`, and nothing else:

- receive broadcast and presence
- send broadcast and presence

The caller must be that row's `owner_id` or `device_user_id`. Do not add a policy that lets every authenticated user read `realtime.messages`. Anonymous phone users are authenticated, and a broad policy would let any phone listen to any robot.

Access is cached until the JWT is refreshed. The local config sets `jwt_expiry` to 3600 seconds. Keep the hosted expiry in that range. A multi-day token would keep a removed operator on the channel until it expired.

Channel name, `private: true`, and the signal payloads are the protocol. Phase 3 implements them. The database side is done here.

## 5. Cloudflare Realtime TURN

A phone on LTE is behind carrier-grade NAT. WebRTC video will not connect without a TURN relay. STUN alone is the fallback for an open network, and it is not enough for the drive between villages.

Create a TURN key in the Cloudflare dashboard under **Realtime → TURN**, or with `POST /accounts/{account_id}/calls/turn_keys`. The response gives you a key id and an API token. The API token is a long-term secret. Store the two values as the environment variables in the next step:

- `CLOUDFLARE_TURN_KEY_ID`
- `CLOUDFLARE_TURN_API_TOKEN`

Phase 2's `GET /api/ice` holds those on the server. It posts `{ "ttl": 86400 }` to:

```text
https://rtc.live.cloudflare.com/v1/turn/keys/{KEY_ID}/credentials/generate-ice-servers
```

with `Authorization: Bearer <CLOUDFLARE_TURN_API_TOKEN>`, and returns the `iceServers` array from the response. That array includes STUN plus short-lived TURN credentials. The browser and the phone never see the API token.

If the two variables are unset, the route returns only `stun:stun.cloudflare.com:3478`.

Credential shape and the revoke call are documented by Cloudflare: [Generate credentials](https://developers.cloudflare.com/realtime/turn/generate-credentials/). `ttl` is 86400 seconds (24 hours). A session longer than that needs a refresh. Phase 3 handles refresh.

You can create the key now and add the variables when the Vercel project exists. The mission does not work on LTE until both are set.

## 6. Vercel environment variables

The web app reads these. Put them in `web/.env.local` for local dev (see `web/.env.example`) and on the Vercel project for deploy. Never prefix the service role key, the Cloudflare token, or the Brevo key with `NEXT_PUBLIC_`. Those prefixes ship the value to the browser.

If the dashboard shows a publishable key (`sb_publishable_...`) instead of the legacy anon key, paste that value into `NEXT_PUBLIC_SUPABASE_ANON_KEY`. A new secret key can go in `SUPABASE_SERVICE_ROLE_KEY` the same way. The variable names stay as they are.

| Name | Safe in the browser | Where the value comes from |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Project Settings → API → Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | Project Settings → API → anon public key |
| `NEXT_PUBLIC_SITE_URL` | yes | The public origin, such as `https://your-host.example`. Optional. Search results, the sitemap, and social cards use it. On Vercel, an empty value falls back to the production host. |
| `SUPABASE_SERVICE_ROLE_KEY` | no | Project Settings → API → service_role key |
| `CLOUDFLARE_TURN_KEY_ID` | no | Cloudflare TURN key id |
| `CLOUDFLARE_TURN_API_TOKEN` | no | Cloudflare TURN key API token |
| `BREVO_API_KEY` | no | Brevo → SMTP & API → API keys. A key with contact access is enough. |
| `BREVO_LIST_ID` | no | Contacts → Lists. The number in the list URL. |
| `BREVO_DOI_TEMPLATE_ID` | no | Marketing → Templates. The number of the double opt-in template. |
| `BREVO_SENDER_EMAIL` | no | Senders, domains and dedicated IPs → Senders. A verified sender address. Needed for motion alerts from cameras, which go out through the same `BREVO_API_KEY`. Without it the Motion panel's alert switch saves, but no e-mail is sent. |
| `CAMERA_HEALTH_SECRET` | no | Any random 24+ characters (`openssl rand -hex 24`). The scheduled job in Supabase sends it to `/api/camera-health`; see `supabase/setup/camera_health_cron.sql`, which you run once in the SQL editor with the same value. Without it no offline or unplugged e-mails go out. |
| `DISCORD_WEBHOOK_URL` | no | Discord → Server settings → Integrations → Webhooks → Copy URL. Gets an alert for every magic-link and Google sign-in attempt, success, and failure, and for every newsletter signup. |

The anon key is public by design. Row-level security is what limits it. The service role key can read and write past those policies, including the waitlist. If it leaks, rotate it in the dashboard. The Brevo key can add people to the newsletter. It stays on the server. If it leaks, delete it in Brevo and make a new one.

The landing form does not send mail until all three Brevo values are set. In Brevo:

1. Create a list for the mission notes. Copy the numeric id from the list URL into `BREVO_LIST_ID`.
2. Create an API key and put it in `BREVO_API_KEY`.
3. Create the confirmation template. Marketing → Templates → Create a template → Email. In advanced settings, set the tag to `optin` and activate the template. The button link is `{{ params.DOIurl }}`. Copy the template id into `BREVO_DOI_TEMPLATE_ID`.

The form tells the person: "By sending this, you ask for mission notes by email. You can unsubscribe any time." Put that same sentence in the confirmation template, above the button. Brevo adds the address to the list only after they click. The click then opens the site at `/?waitlist=confirmed`. That address is the public site URL from the table above, or the Vercel production host when the site URL is empty.

Android, in a later phase, gets `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `WEB_BASE_URL` from `android/local.properties` on the machine that builds the app. It uses the anon key, then an anonymous user token. It never gets the service role key.

## 7. Local stack

`supabase/config.toml` turns on anonymous sign-ins, points Auth at `http://localhost:3000`, and allows `http://localhost:3000/auth/callback`. Magic-link messages show up in the local inbox URL that `supabase start` prints (Inbucket), not in a real mailbox.

```bash
supabase start
supabase db reset
```

`db reset` recreates the local database and runs the migration. It does not touch the hosted project.

Hosted settings that this file cannot set: Google (until you uncomment the block), the production redirect URLs, and Realtime **Allow public access** off.

## 8. How to tell it worked

In the dashboard:

- **Table Editor** shows `robots` and `waitlist`.
- `waitlist` has RLS on and no policies. Selecting it through the SQL editor still works, because that session is the database owner and bypasses RLS. The Data API cannot read it.
- **Database → Functions** lists `register_device` and `claim_robot`.
- **Authentication → Policies** (or the Realtime policies on `realtime.messages`) shows the two robot-participant policies.

`anon` cannot call the functions and cannot read either table. A signed-in phone can register itself and can open only its own `robot:<id>` channel. A signed-in operator can claim a live code, rename, delete, and open that same channel. A signed-in stranger can do none of those.

To replay those checks, and the trip rules in section 13, on a local Postgres, without the Supabase CLI:

```bash
supabase/tests/run.sh
```

The script creates a throwaway database, applies a small stand-in for Auth and Realtime, applies every migration, and asserts the privileges and the pairing rules. It needs a local Postgres superuser named `postgres`. It does not connect to your hosted project.

## 9. Web app

The site is `web/`. From the repo root, after the values in section 6 are filled in:

```bash
cd web
cp .env.example .env.local
npm install
npm run dev
```

Open `http://localhost:3000`.

On Vercel, set the Root Directory to `web` and the framework to Next.js. `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are baked in at build time, so set them before the first deploy and redeploy if they change. The service role key, the Cloudflare token, and the Brevo key are read on the server for each request.

Routes:

- `/` is the public landing page. The mission stays there: one village to the next. The waitlist posts to `/api/waitlist`.
- `/articles` and `/articles/<slug>` are the guides under that trip: an old phone as a security camera, the same phone as a mobile robot, and how the link works. `/robots.txt` and `/sitemap.xml` list those pages and leave `/app`, `/login`, `/dev`, `/api`, and `/auth` out of the index.
- `/login` sends a magic link or starts Google, both with PKCE.
- `/auth/callback` exchanges the code, then sends the operator to `/app`.
- `/app` is mission control. It lists that operator's robots, pairs them, and drives the ones that are online. An anonymous session is sent back to `/login` and never sees the page. It shows the best distance so far against the 3.9 km crossing.
- `/app/trips` lists the operator's trips: date, distance, duration, average speed, lowest motor-pack voltage, link drops, a public switch, and a note. `/app/trips/<id>` shows the route, speed and motor-pack charts, where the link dropped, and progress toward 3.9 km.
- `GET /api/ice` requires `Authorization: Bearer <supabase access token>`. It works for an operator and for a robot's anonymous user. With both Cloudflare variables set, it returns short-lived TURN credentials (ttl 86400). With either variable missing, it returns only `stun:stun.cloudflare.com:3478`. If Cloudflare is configured and the call fails, the route returns 502.
- `/dev/robot` exists only in `next dev`. It is a second browser tab that pretends to be the phone.

The newsletter form allows 5 posts per IP address per 10 minutes, counted in memory on each server instance. A hidden `company` field is a honeypot: if it is filled, the route pretends the signup worked and stores nothing. A real address is sent to Brevo's double opt-in endpoint. Brevo mails the confirmation. The address joins `BREVO_LIST_ID` only after that click. The same address is also written to `waitlist` when the service role key is set. That row is a local copy of the request. A Brevo duplicate gets an "already on the list" message. A duplicate row does not change the answer: if Brevo just sent a confirmation, the person still sees the check-your-inbox message. If Brevo accepts the address and the local insert fails for another reason, they still see that message. If any Brevo variable is missing, the form says the list is not plugged in. Open a magic link in the same browser that requested it, because the PKCE verifier lives in that browser.

`cd web && npm test` checks the email, Brevo signup, rate limit, pairing code, ICE, protocol, and drive helpers. `npm run build` and `npm run typecheck` check the app.

## 10. Try a call before the phone exists

Anonymous sign-ins have to be on, and CAPTCHA has to be off. Then:

1. `cd web && npm run dev` and open `http://localhost:3000`.
2. Sign in and stay on `/app`.
3. Open `http://localhost:3000/dev/robot` in the same browser. Allow the camera. The simulator keeps its own session, so it does not replace your login.
4. Type the 6-character code into Add robot.
5. Click the robot. The picture starts small, then jumps to the stage. WASD drives, Shift boosts, Space stops, Esc stops everything. Hold T, or hold the talk button, the first time you want to speak. Unmute Kevin to hear the phone.

On localhost the two tabs can usually connect without TURN. The simulator does not record trips; only the phone does. The map uses OpenStreetMap tiles, so the browser has to be allowed to load `tile.openstreetmap.org`. The simulator's position is invented, starting in western Slovakia, and it moves when you drive. Nothing it reports is stored in the database.

## 11. Android app

The phone app is `android/`. It signs in once as an anonymous user, keeps that session on the device, and calls `register_device()`. Until someone claims the code in mission control, the screen shows the six characters. After that it shows Kevin's face, joins `robot:<id>`, and answers the operator's call.

Build values come from `android/local.properties` (gitignored). Copy the example and fill in the same project URL and anon key the website uses, plus the origin of mission control:

```bash
cd android
cp local.properties.example local.properties
```

| Name | Example |
| --- | --- |
| `sdk.dir` | Android SDK path. Android Studio writes this. |
| `SUPABASE_URL` | `https://<project-ref>.supabase.co` |
| `SUPABASE_ANON_KEY` | anon or publishable key |
| `WEB_BASE_URL` | `https://your-host` or `http://192.168.x.x:3000` while you are on the same Wi-Fi |

`WEB_BASE_URL` is the site that serves `GET /api/ice`. A phone cannot use `localhost` for your computer. Use the computer's LAN address for a local trial. Debug builds allow cleartext HTTP, so a `http://` base URL works there. Release builds allow `https` only.

Do not put `SUPABASE_SERVICE_ROLE_KEY` or `CLOUDFLARE_TURN_API_TOKEN` in this file. The app sends its user access token to `/api/ice` and receives short-lived TURN credentials. On LTE the call needs those Cloudflare variables set on the web app, from section 5.

Anonymous sign-ins must be on, and CAPTCHA must be off, or the phone cannot register. That is section 3.

The app targets Android 15 (API 35) and still installs on Android 8. Current Jetpack Compose needs the Android 37.2 platform to compile. Android Studio downloads that platform when you sync. It does not change which phones can run the app.

Open the `android/` folder in Android Studio, or from a machine with the SDK:

```bash
cd android
./gradlew assembleDebug
```

Install `app/build/outputs/apk/debug/app-debug.apk` on the phone (min Android 8). Grant camera, microphone, location (precise and approximate), nearby devices, notifications, and on Android 13+ phone state, which only tells LTE from 5G. The app then asks once to be left out of battery optimisation; allow it for long drives. The notification stays up while Kevin is paired, with one button: **Standby** (or **Wake** while on standby). Standby stops the motors, drops the call, and turns off the camera, microphone, sensors, and board link, but keeps the phone reachable so mission control can wake it. Long-press the standby screen to turn him fully off; then only a tap on the phone wakes him. Tapping the notification opens the face.

Mount the phone standing in portrait, with the back camera facing forward. Heading, pitch, and roll are measured for that position: upright is 0° pitch and 0° roll, and more than 60° either way counts as fallen over (`flipped`). A GPS position counts as a fix only while it is less than 10 seconds old.

The whole screen is Kevin's face, mint with ink eyes and smile, as on the website, with two things that never change: a shine in each eye and soft coral cheeks. His mood follows what the phone knows, most important first: Dizzy (on his side, swirly eyes), Scared (a bump), Worried for 5 seconds when the motor board drops, Hello (an operator just arrived: a wink and a hop), Talking (operator's voice, mouth moves), Excited (full speed), Focused (driving), Listening ("Hear" on, head tilted), Tired (battery under 15 % or the phone running hot), Happy (operator here, standing still), Searching (a call is being set up), Bored (waiting, content, looks around), and Sleeping after 2 minutes alone. While driving, his eyes look into the turn. He blinks at random, sometimes twice. Tap the face to hide the status line. Notes under the face clear themselves after 10 seconds.

While the code is on screen, the phone asks every 5 seconds whether it was claimed. Once paired, it checks every 30 seconds, which is enough to notice a rename or a removal. If the signal channel cannot be joined, for example with no LTE at start-up, it retries after 1, 2, 4, 8, and then every 15 seconds.

Bluetooth looks for HM-10 (`0000ffe0-…`) and Nordic UART, then for the names HMSoft, BT05, MLT-BT05, JDY, VEXLE2, and Kevin. A board with its own serial-port ids is used if it has one characteristic to write and one to notify. The last board address is remembered. Searching never stops while no board is connected: windows filtered to the board services take turns with open windows that hear every device. Unknown devices are never joined on their own; Mission control lists everything the phone hears ("Bluetooth near Kevin", refreshed each second) and the operator can pick one to connect. Drive lines are `D <l> <r>` at 20 Hz. If the operator is quiet for 500 ms, or the call drops, the phone sends `S`. The board's own 400 ms stop is section 12.

## 12. Arduino Nano firmware

The sketch is `firmware/arduino-hm10/arduino-hm10.ino`. It targets a 5 V Nano (ATmega328P), an HM-10 at 9600 baud on SoftwareSerial, and two L9110S modules with four independent channels: two motors on the left, two on the right, each on its own channel. Pins, the divider resistors, and the 5 V ADC reference are constants at the top.

| Nano | Connect |
| --- | --- |
| D2 | HM-10 TX (3.3 V straight in) |
| D4 | HM-10 RX through 1 kΩ, with 2 kΩ from that joint to GND |
| D5, D6 | L9110S #1 A-IA, A-IB: left front motor |
| D3, D7 | L9110S #1 B-IA, B-IB: left rear motor |
| D9, D10 | L9110S #2 A-IA, A-IB: right front motor |
| D11, D8 | L9110S #2 B-IA, B-IB: right rear motor |
| A0 | Midpoint of the pack divider. Default 30 kΩ from the pack and 10 kΩ to GND, safe to about 16 V. Set `BATTERY_DIVIDER_FITTED` to 1 in the sketch once it is wired; with 0 the board sends no `B` lines and the site shows the pack as unknown. |
| GND | HM-10 GND and both L9110S GND |

If **A** turns right and **D** turns left while **W** and **S** are right, the two sides are wired the other way round. Set `#define SWAP_SIDES 1` at the top of the sketch and upload it again, or swap the motor leads of the two L9110S modules. To check first, lift the wheels and hold **D**: the left wheels must turn forward and the right wheels backward.

Every motor's first pin (IA) is a PWM pin; the second (IB) only switches. Forward is IA = PWM, IB = LOW; reverse holds IB HIGH and inverts the PWM on IA, so the rear motors on the plain digital pins D7 and D8 reverse as smoothly as the front ones. Both motors on a side always get the same speed. All four run at the same PWM frequency, about 977 Hz. Speeding up is limited to 10 % every 20 ms (0 to full in 200 ms); slowing down, `S`, and the watchdog act at once. Speeds 1–100 % are spread over `MIN_PWM`–255 (default 60), so the slowest speed still turns the wheels. Raise `MIN_PWM` if Kevin does not move at low speed, lower it if he jumps off the line.

Power the L9110S modules from the pack (2.5–12 V), not from the Nano 5 V pin. On a single 3.7 V cell, run the Nano from a 5 V USB converter. D0 and D1 stay free for USB. A stock HM-10 advertises as HMSoft. Leave it in transparent mode. Do not send AT commands from the sketch.

Positive `D` values drive a wheel forward. If one wheel runs backward, swap its two direction wires.

In Arduino IDE, open the sketch, choose Board "Arduino Nano" and Processor "ATmega328P". Cheap clones often need "ATmega328P (Old Bootloader)" when the upload fails. From a machine with `arduino-cli`:

```bash
arduino-cli compile --fqbn arduino:avr:nano firmware/arduino-hm10
arduino-cli compile --fqbn arduino:avr:nano:cpu=atmega328old firmware/arduino-hm10
```

The second one is the old bootloader. Upload with `arduino-cli upload -p /dev/ttyUSB0 --fqbn arduino:avr:nano:cpu=atmega328old firmware/arduino-hm10`, using the port the Nano actually enumerates. With no `D` or `S` for 400 ms the motors coast. `B <mV>` goes back to the phone once a second when `BATTERY_DIVIDER_FITTED` is 1.

## 13. Trips

Every mission is a trip: the phone logs one sample a second while an operator call is live, keeps it in its own storage, and uploads it when it ends and the phone has internet. Start and end rules, the sample fields, the distance filter, and the upload are in [protocol.md](protocol.md#trips).

The migration `20261207120000_trips.sql` adds:

- `public.trips`: one row per trip. The phone makes the id, so a retried upload updates the same row. The owner can read, delete, and change `is_public` and `note`; nothing else.
- `public.trip_points`: one row per second, primary key `(trip_id, ts)`. The owner can read them. Deleting a trip or the robot deletes its points.
- `record_trip(p_trip jsonb)` and `record_trip_points(p_trip_id uuid, p_points jsonb)`: the only way to write. Only the phone of a paired robot can call them (its anonymous session, the same one it uses for `register_device`), and only for its own trips. Up to 1000 points per call; a point already stored is skipped.
- `public_trip_route(p_trip_id uuid)`: the route of a public trip without its first and last 150 m and without points less accurate than 25 m. Anyone can call it, signed in or not.

Public trips: anyone, including `anon`, can read the summary row of a trip whose `is_public` is true, without `robot_id`. Raw points of a public trip are not readable through the Data API; the public site uses `public_trip_route()` instead, so the start and end, usually home, stay private. The landing page shows the latest three public trips under the timeline, cached for five minutes.

Storage on the phone is small: an hour is 3600 lines, about 0.7 MB. Files stay until the upload is confirmed, so trips driven far from any network wait on the phone and go up the next time it has internet and no call is live.

