# Protocol

This is the wire contract between mission control, the phone, and the motor board. The TypeScript shapes live in `web/lib/protocol.ts`. The phone mirrors them in `android/app/src/main/java/dev/kevintherover/robot/protocol/Wire.kt`. Robot-reported numbers are for the live call. The one exception is trips: the phone logs one sample a second of each mission and uploads it when it ends (see Trips, at the end).

## Signaling

Channel name: `robot:<robot uuid>`.

The channel is private. Broadcasts do not echo back to the sender (`broadcast.self` is false). Realtime "Allow public access" stays off, so the existing row-level policies are what let the phone and its owner in.

Presence:

- The phone tracks `{ "role": "robot", "appVersion": "<string>", "power": "awake" }`. `power` is `"awake"` or `"standby"`; a phone that leaves it out is awake.
- The operator tracks `{ "role": "operator" }`.

A robot is online when at least one presence entry has `role: "robot"`. It is on standby when every robot entry says `power: "standby"`. Mission control places a call only to a robot that is online and not on standby.

## Power

Broadcast event name: `power`, operator to phone. It travels on the channel, not the data channel, so it reaches a phone on standby, which has no call.

```json
{ "type": "standby" }
{ "type": "wake" }
{ "type": "off" }
```

| State | Camera, mic, GPS, motor board | Screen | Channel | Woken by |
| --- | --- | --- | --- | --- |
| awake | on | face | joined, `power: "awake"` | – |
| standby | off | black, lowest brightness | joined, `power: "standby"` | `wake` from mission control, the notification, or a tap |
| off | off | may sleep | closed | a tap on the phone only |

- `standby` ends the mission. The phone re-tracks presence as standby first, then closes the call, the camera, the sensors, and the board link. Mission control hangs up when it sees the presence change. The operator sends `stop` before `standby` or `off`.
- `wake` starts the board, sensors, and call, then re-tracks presence as awake, so the next offer has a call to land in.
- `off` is what the notification's Stop used to do: the phone leaves the channel and stays off across restarts until someone taps Wake me.
- The phone goes to standby by itself after 10 minutes without a live operator call. The notification's button is Standby (or Wake on standby). Turning off on the phone is a long press on the standby screen.
- Standby survives a restart of the app, so a phone left on standby does not come back with the camera on.
- The screen stays on during standby on purpose. With the screen off, Android's Doze can cut the network, and then nothing could wake Kevin.

Broadcast event name: `signal`.

```json
{ "type": "offer", "session": "<uuid>", "sdp": "..." }
{ "type": "answer", "session": "<uuid>", "sdp": "..." }
{ "type": "candidate", "session": "<uuid>", "from": "operator", "candidate": "...", "sdpMid": "0", "sdpMLineIndex": 0 }
{ "type": "bye", "session": "<uuid>" }
{ "type": "bye", "session": "<uuid>", "reason": "busy" }
{ "type": "offer", "session": "<uuid>", "sdp": "...", "takeover": true }
```

`from` is `"operator"` or `"robot"`. `sdpMid` and `sdpMLineIndex` may be null.

The operator is always the offerer. `session` is a new UUID for each peer connection. On the phone, an offer with a different session replaces the current peer connection. One operator drives a robot at a time. Remote ICE candidates are queued until the remote description is set. Candidates that arrive before the offer are queued by session id.

## WebRTC media

The operator offer contains:

- a video transceiver, `recvonly`
- a second video transceiver, `recvonly`: the phone's other camera as a small picture
- an audio transceiver, `sendrecv` (the operator microphone track is added on the first push-to-talk and stays disabled until the button or the T key is held)
- a data channel named `control`, unordered, `maxRetransmits: 0`

The phone answers with Unified Plan, adds the camera and microphone after `setRemoteDescription`, and plays the operator's audio on the loudspeaker.

The first video transceiver carries the camera named by `cam` (the big picture). If the phone can stream both cameras at once (Android 11+ `CameraManager.getConcurrentCameraIds()`), the second carries the other camera at 320×240, 15 fps, 250 kbps. Otherwise the second is `inactive` and `cam` switches the one camera as before. With both on, `cam` swaps the tracks between the two senders, so no renegotiation happens. If the second camera fails mid-call the phone drops it; the operator page hides the small picture while its track is muted. Telemetry `media` describes the big picture; `bitrateKbps` is the sum of both.

The operator switches quality with a data-channel message. The phone applies it with a capture-format change and RTP sender parameters (`maxBitrate`, `maxFramerate`).

| Level | Size | Frame rate | Max bitrate |
| --- | --- | --- | --- |
| `thumb` | 320×240 | 10 fps | 150 kbps |
| second camera | 320×240 | 15 fps | 250 kbps |
| `full` | 1280×720, or 640×480 if the camera cannot do 720p | 24–30 fps | 1.5 Mbps |

Thumbnails stay on `thumb`. The selected robot is asked for `full`, and its audio element is the one that can be unmuted.

## Data channel

JSON text. The phone may omit telemetry groups it does not have.

Operator to phone:

```json
{ "t": "drive", "l": 0, "r": 0, "n": 41 }
{ "t": "stop", "n": 42 }
{ "t": "cam", "facing": "back" }
{ "t": "quality", "level": "thumb" }
{ "t": "mic", "on": true }
{ "t": "torch", "on": true }
{ "t": "ping", "ts": 1730000000000 }
{ "t": "board", "id": "AA:BB:CC:DD:EE:FF" }
{ "t": "board_search" }
{ "t": "board_release" }
```

`l` and `r` are integers from -100 to 100. Drive is sent at 20 Hz while the wheels should be turning. `facing` is `"front"` or `"back"`. `level` is `"thumb"` or `"full"`. `mic` is the phone microphone, not the operator's push-to-talk. `torch` is the back camera's flash, used as a lamp (the Light button, or L). A `ping` is answered with `pong` carrying the same `ts`.

Phone to operator, telemetry about once a second:

```json
{ "t": "telemetry", "ts": 0,
  "gps": { "lat": 0, "lon": 0, "alt": 0, "acc": 0, "speed": 0, "bearing": 0, "sats": 0, "fix": true },
  "motion": { "heading": 0, "pitch": 0, "roll": 0, "bump": false, "flipped": false },
  "phone": { "battery": 0, "charging": false, "batteryTempC": 0, "thermal": "none" },
  "net": { "type": "LTE", "signalDbm": 0, "level": 0, "operator": "" },
  "env": { "lux": 0, "pressureHpa": 0 },
  "board": { "ble": "connected", "rssi": 0, "profile": "hm10", "motorMv": 0, "name": "HMSoft", "nearby": [] },
  "media": { "cam": "back", "quality": "thumb", "mic": true, "torch": false, "rttMs": 0, "bitrateKbps": 0, "fps": 0, "width": 0, "height": 0, "lossPct": 0 },
  "uptimeS": 0 }
```

`media.torch` is left out by a phone whose back camera has no flash; mission control then shows "No light".

Light:

- The lamp is the back camera's flash, whichever camera is in the big picture.
- While the back camera streams, the phone adds `FLASH_MODE_TORCH` to its running capture request (Android refuses `setTorchMode` for an open camera). A new capture session (size change, camera switch, the small picture waking) starts dark, so the phone lights it again on that session's first frame. While the back camera is closed, the phone uses `CameraManager.setTorchMode`.
- The lamp goes out at the end of every call. Mission control sends `torch` again when a call it had lit comes back.
- If the phone cannot light it, it reports `torch: false` and shows an error.

Enums:

- `thermal`: `none`, `light`, `moderate`, `severe`
- `net.type`: `LTE`, `5G`, `WIFI`, `NONE`
- `board.ble`: `connected`, `scanning`, `off`
- `board.profile`: `hm10`, `nus`

```json
{ "t": "pong", "ts": 0 }
{ "t": "event", "kind": "bump" }
```

`kind` is `bump`, `flipped`, `ble_lost`, `ble_ok`, `ble_unusable`, or `low_battery`.

`board.profile` is `hm10`, `nus`, or `uart` (a clone found by its characteristics). `board.id` is the connected board's address (left out while not connected). `board.manual` is true after the operator released the board.

`board.nearby` lists up to 12 Bluetooth LE devices the phone heard in the last 25 s, strongest first: `{ "id": "AA:BB:…", "name": "VEXLE2", "rssi": -58, "known": true }`. It is filled while no board is connected, and while a connected phone searches. `known` means the phone would connect to it on its own.

Which board a phone joins on its own:

- With a remembered board: only that one. Two robots side by side never take each other's board.
- With none (a fresh phone): any HM-10, Nordic UART, or known name, as before.
- After `board_release`: none. The phone waits for the operator.

Operator commands:

- `board`: stop searching and try this device, even if unknown, even while another board is connected. On success it becomes the remembered board. A device without a usable serial port sends `ble_unusable`.
- `board_search`: keep the current board and run the open scan for 40 s, so mission control can list other boards. The scan never switches boards on its own.
- `board_release`: stop, disconnect, forget the board, and wait for a pick. The released board starts advertising again, so another robot can take it.

A connected HM-10 does not advertise, so mission control also lists boards that other robots of the fleet report as `board.id`. Taking one, or swapping boards between two robots, sends `board_release` to the robot holding it, waits 1.5 s, then sends `board` to the new one.

## Auto

The phone decides who turns the wheels (`Pilot.kt`): stop first, then the safety checks, then the operator, then Kevin himself. Auto does two things: drive straight ahead for a set time, or drive through points on the map. It sees no obstacles.

```json
{ "t": "auto", "action": "start", "id": "<uuid>", "n": 43, "speed": 40, "seconds": 10 }
{ "t": "auto", "action": "start", "id": "<uuid>", "n": 43, "speed": 40, "route": [[48.320114, 17.550213], [48.320301, 17.550377]] }
{ "t": "auto", "action": "pause", "id": "<uuid>", "n": 44 }
{ "t": "auto", "action": "resume", "id": "<uuid>", "n": 45 }
{ "t": "stop", "n": 46, "soft": true }
{ "t": "watch" }
```

- `id` is one press. Mission control repeats the request every 250 ms, with the same `id` and a new `n`, until the phone answers with that `id`; after 3 s it gives up and sends a stop. The phone acts on an `id` once.
- `n` is counted together with drive and stop. A start or resume whose `n` is not above the newest is dropped, so a late start never undoes a stop. A pause always passes.
- `speed` is 10 to 60 percent, `seconds` at most 30; the phone cuts anything above.
- `route` is 1 to 20 points as latitude and longitude, each at most 100 m from the one before (the first from Kevin) and 300 m in all. One unreadable point and the whole command is dropped; it never falls back to `seconds`. Speed on a route is at least 25.
- `soft` on a stop means the operator let go of the controls or the tab lost focus. It ends their own drive only. A stop without it (Space, button A, STOP ALL, another robot on stage) ends Auto and its task. An older phone ignores the word and stops.
- `watch` goes out twice a second and after every state while `mode` is `auto`, but only while the page is visible. With no message at all for 2 s the phone pauses. When the page is hidden (another tab, a minimised window, a locked phone) mission control also sends a `pause` at once, so Kevin never drives himself while nobody can see where he goes.

The phone sends its state at every change, and in telemetry as `auto` (left out in camera mode; an older app never sends it, and mission control then shows no Auto):

```json
{ "t": "auto", "auto": { "mode": "paused", "rev": 12, "reason": "bump", "id": "<uuid>", "canResume": true, "secondsLeft": 6 } }
```

`mode` is `manual`, `auto`, or `paused`. `rev` rises with every change; an older one is ignored. After a start or resume Kevin waits 2 s, beeps, and shows his round-eyed face. Any non-zero drive takes over at once (`manual`, `taken_over`). He never returns to Auto by himself: `resume` goes on straight ahead from where he then stands, for the time that was left.

The state also has `routes` (this app can drive a route; mission control offers the planner only then), `north` (he knows where north is), and on a route `points`, `point` (the one he drives to, from 1), `metersLeft`, and `phase`: `north`, `turn`, `gps` (standing, waiting for GPS), `blocked` or `blind` (see Eyes, also when driving straight), or nothing while he drives.

How a route is driven (`Route.kt`, `Pilot.kt`):

- **North.** The gyroscope knows every turn but not where north is, and the motors bend the compass. While both sides turn forward on a fairly straight line, at least 4 m, the GPS track minus the gyroscope is north. Also while the operator drives. Not known, or older than 5 minutes: the route starts with up to 10 m straight ahead.
- **Line.** He steers at a spot 5 m ahead on the line between two points. A point counts within 3 m, or when passed within 6 m. More than 15 m beside the line pauses him.
- **GPS.** Only positions from GPS itself, at most 3 s old and 8 m or better. Worse: he stands, up to 20 s, then pauses.
- **Turns** above 50° are driven with one side standing. The last 5 m go at 35 at most.
- `resume` goes to the same point from where he then stands.

| `reason` | Meaning |
| --- | --- |
| `taken_over`, `stopped`, `asked`, `done` | the operator drove, stopped, or paused; the time is over |
| `link` | the call dropped, or 2 s of silence |
| `board` | the motor board is not connected |
| `tilt` | fallen over, or leaning 25° from how he stood at the start for 0.3 s |
| `bump` | a hard knock |
| `sensor` | no heading newer than 0.3 s |
| `off_course` | 45° off the heading for 1.5 s: spinning or stuck |
| `battery`, `hot` | phone under 10 % and not charging, or in thermal state `severe` |
| `arrived` | at the last point |
| `gps`, `north` | no GPS good enough; north not found within 10 m or 40 s |
| `corridor`, `far` | 15 m beside the line; the next point is out of range |
| `stuck` | wheels turn and GPS moves less than 1.5 m in 15 s, or the route takes far too long |
| `blocked` | something in front of him for 20 s (only with the brake on, see Eyes) |
| `blind` | the brake is on and the camera or the model gives nothing fresh, or too slowly |
| `driving` | refused: the operator is driving right now |

## Eyes

Everything for seeing the ground is in place except the model. `createEye` in `vision/Eye.kt` returns null, so today no picture is touched, telemetry has no `view`, and Auto drives as before.

The way from picture to wheels:

1. `RobotCall.kt` takes frames of the back camera during a call, only when the model is free, at most 5 a second.
2. `EyeFrames.kt` makes them small, upright, and RGB, in the size the model asks for.
3. The model (`Eye`) says for each cell what is there: `Free`, `Rough`, `Obstacle`, `Living`, `Water`, or `Unknown`. All but the first two block; not sure counts as blocked.
4. `Clearance.kt` turns that into free metres left, ahead, and right, up to 8, from the camera's height, its tilt, and the lens angle Android gives. Sideways lean is not corrected.
5. `Pilot.kt` decides. `EyeWorker.kt` runs the model on its own thread and rests as long as it works, twice as long on a warm phone.

To add a model: write an `Eye`, return it from `createEye`. It starts in `watch`.

Telemetry then has:

```json
{ "view": { "eye": "model 1", "use": "watch", "heightCm": 20, "costMs": 60, "everyMs": 200, "left": 8, "center": 2.4, "right": 8 } }
```

Without `left`, `center`, and `right` there is nothing fresh. Mission control sets it with:

```json
{ "t": "eye", "use": "brake" }
{ "t": "eye", "heightCm": 18 }
```

- `off`: the model does not run. `watch`: shown and logged, changes nothing. `brake`: Auto slows to 30 at 2.5 m, stands at 0.8 m, goes on at 1.1 m, and pauses after 20 s. The operator's own driving is never braked.
- With `brake` and looks more than 250 ms apart, at most 35; more than 500 ms, Auto does not start. A view older than 1 s makes him stand, after 10 s pause.
- The phone keeps both settings. Height is 3 to 150 cm.

## Logs

Mission control downloads the phone's logs over the live call. It opens a second data channel named `logs`, ordered and reliable (the `control` channel drops lost messages, a file may not), and sends one request. No new offer is needed. A phone with an older app ignores the channel; mission control gives up after 10 s.

```json
{ "t": "logs", "hours": 24 }
```

Without `hours`, everything. The phone answers on the same channel:

```json
{ "t": "logs_wait", "reason": "packing" }
{ "t": "logs", "name": "kevin-logs-20261218-134400.zip", "size": 1234567 }
{ "t": "logs_end" }
{ "t": "logs_error", "reason": "empty" }
```

- `logs_wait` with `packing` comes at once. The header `logs` follows when the zip is ready, then `size` bytes in binary messages of at most 16 kB, then `logs_end`.
- While the wheels turn the phone holds the download back and sends `logs_wait` with `driving` about every 5 s. At most about 256 kB wait in the channel.
- `logs_error` is `empty` or `failed`. Closing the channel cancels. One download at a time: a new channel replaces the old one.

The zip has `about.txt` and the files from the app's private `files/logs`, oldest deleted first above 200 MB:

| File | One line is | Written |
| --- | --- | --- |
| `events-<utc>.jsonl` | `ts`, `level` (`i`, `w`, `e`), `tag`, `text`, `error` | every log call of the app: link, stops, the 500 ms watchdog, board and sensor events, a status line a minute, why the app ended last time |
| `drive-<utc>.jsonl` | `ts`, `by`, `link`, `l`, `r`, `sent`, `sentAgoMs`, `ble`, `motorMv`, `heading`, `pitch`, `roll`, `yaw`, `yawWant`, `north`, `point`, `left`, `phase`, `freeL`, `free`, `freeR`, `freeAgeMs`, `bump`, `lat`, `lon`, `acc`, `speed`, `bearing`, `fix`, `rttMs` | 10 a second while the wheels turn and 5 s after, once a second while an operator only watches |
| `crash-<utc>.txt` | a stack trace | when the app crashes |

`by` is who turns the wheels: `operator`, `auto`, or `nobody`. `yaw` and `yawWant` are the heading Auto steers by and the one it holds; they come from the gyroscope, so their zero is not north; `yaw` plus `north` is degrees from north, once GPS has shown it. `l`/`r` are what was asked for, `sent` the last line Bluetooth took for the board, `sentAgoMs` how long before. A missing reading is left out. Sign-in tokens, keys, and pairing codes are taken out before a line is written. The same zip, for the last 7 days, comes from Share logs on the phone's screen.

## BLE

The phone picks whichever profile the board exposes.

| Profile | Service | Write (phone to board) | Notify (board to phone) |
| --- | --- | --- | --- |
| HM-10 / AT-09 / BT05 | `0000ffe0-0000-1000-8000-00805f9b34fb` | `0000ffe1-0000-1000-8000-00805f9b34fb` | `0000ffe1-0000-1000-8000-00805f9b34fb` |
| Nordic UART (ESP32, later) | `6e400001-b5a3-f393-e0a9-e50e24dcca9e` | `6e400002-b5a3-f393-e0a9-e50e24dcca9e` | `6e400003-b5a3-f393-e0a9-e50e24dcca9e` |

ASCII lines, at most 20 bytes, ending in `\n`.

```text
D <l> <r>    drive, -100..100     example: D 60 -60
S            stop
B <mV>       motor battery, 1 Hz  example: B 7600
```

`D` and `S` go from the phone to the board. `B` comes back.

## Failsafe

1. The board stops the motors if no command arrives for 400 ms. The Nano sketch is `firmware/arduino-hm10/arduino-hm10.ino`.
2. The phone writes to the board at 20 Hz. If no drive arrives from the operator for 500 ms, it sends `S`. On data-channel close, ICE failure, or `bye`, it sends `S` immediately.
3. The browser sends a soft stop to the selected robot on window blur, a hidden tab, joystick release, or gamepad disconnect (see Auto). A full stop happens on Space and gamepad button A. STOP ALL (and Esc) stops every connected robot. The control channel does not retransmit, so every stop is sent 3 times, 50 ms apart; a drive in between cancels the rest. Each drive and stop carries `n`, a number that rises with every one the window sends. The phone keeps the newest `n` seen on the current control channel and drops a drive whose `n` is not above it, so a drive delivered after a newer stop does not start the wheels again. A stop always passes. A command without `n` (an older web app) passes too.

## Call lifetime

Mission control subscribes to every owned robot and places a call when that robot's presence is online. The link is `connecting`, `live`, `reconnecting`, `busy`, or `offline`.

One operator window drives a robot at a time. While its control channel is open, the phone answers any other offer with `bye` and `reason: "busy"`; that window shows "Busy elsewhere", asks again every 15 s, and offers "Take over here". A take-over offer carries `takeover: true`: the phone sends `bye` with `reason: "replaced"` to the old session and accepts the new one. The old window treats `replaced` like `busy`. Pages send `bye` on `pagehide`, so a reload frees the robot at once.

Switching the robot on stage sends `stop` to the robot leaving it, turns its microphone off, and detaches the operator's microphone from every robot but the one on stage. Drive input to the new robot starts only after every key, stick, and gamepad axis is back at rest. Reconnect waits 1s, then 2s, 4s, 8s, and then 15s, with a new session id each time. Going offline closes the peer connection and sends `bye`.

## Trips

A trip is one mission. The phone records it on its own storage, so it works with no internet in the field, and uploads it later. Mission control does not send anything for trips; nothing on the data channel or the board lines changes.

Start and end:

- A trip starts the first second an operator call is live while the phone is awake.
- A link that drops and comes back is the same trip; the drop is in the samples.
- A `bye` ends the trip at the bye, unless a new call is live within 60 s (a page reload).
- Standby or off ends it at once. With no live call for 10 minutes it ends at the last live second.
- A trip still open when the app starts again (a crash, a dead battery) ends at its last sample.

Samples, once a second, taken from the telemetry the phone already sends (no extra sensor or GPS wakeups). One JSON object per line in `files/trips/active/<trip id>.jsonl`, flushed every 5 s:

```json
{ "ts": 1765101600000, "lat": 48.1, "lon": 17.1, "gps_accuracy_m": 4.5, "gps_speed_mps": 1.1, "heading": 92,
  "cmd_l": 60, "cmd_r": 60, "drove": true, "motor_mv": 7400, "phone_battery_pct": 81, "phone_temp_c": 31.5,
  "rtt_ms": 90, "loss_pct": 0.4, "ble_state": "connected", "link": true }
```

`ts` is epoch milliseconds. A missing reading is left out: no fresh GPS fix (older than 10 s), no board, no call. `cmd_l`/`cmd_r` are the wheels turning at that moment, by the operator or Auto, 0 when nobody drives. `drove` is whether the wheels turned at any time since the sample before, so a push shorter than a second counts; trips from an older app have no `drove`. `link` is whether the call was live.

Summary, worked out on the phone:

- Distance: the sum of GPS segments. A point is skipped when it has no fix or is less accurate than 25 m, when the step from the last counted point is faster than 10 m/s (a jump), or shorter than 3 m (standing-still wander). A step counts only if the wheels turned since the last counted point (`drove`); while he stands the last point follows the GPS, so a poor fix wandering more than 3 m adds nothing. Samples without `drove` count as if the wheels turned.
- Moving time: segments of at least 0.3 m/s. Average speed: distance in those segments over moving time. Max speed: the fastest counted segment.
- `min_motor_mv`: the lowest `B` reading. `link_drops`: changes from live to not live, without the final hangup of a trip that ended with a bye.

Upload, when the trip has ended and no call is live: `record_trip(p_trip)` with the summary, then `record_trip_points(p_trip_id, p_points)` in batches of 500. Both are idempotent: the trip id is made on the phone, and points are keyed by `(trip_id, ts)`. The files stay on the phone until every batch is confirmed; progress is saved after each batch. A failure retries after 10 s, 30 s, 1 min, 2 min, then every 5 min, and sooner when a network comes up. `heading` and `ble_state` stay on the phone.

