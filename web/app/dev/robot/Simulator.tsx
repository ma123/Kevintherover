"use client";

import Link from "@/shared/navigation/Link";
import { useEffect, useRef, useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { RobotVideo } from "@/components/mission/RobotVideo";
import { loginErrors } from "@/lib/login-errors";
import {
  DRIVE_WATCHDOG_MS,
  TELEMETRY_MS,
  type CameraFacing,
  type EventKind,
  type EyeUse,
  type OperatorCommand,
  type QualityLevel,
} from "@/lib/protocol";
import { fetchIceServers } from "@/lib/rtc/ice-client";
import { RobotEndpoint } from "@/lib/rtc/RobotEndpoint";
import { openRobotChannel } from "@/lib/rtc/signaling";
import { SIM_START, stepPose, type SimPose } from "@/lib/sim-motion";
import { SimPilot } from "@/lib/sim-pilot";
import { createSimulatorClient } from "@/lib/supabase/simulator";

type Status = "booting" | "config" | "error" | "code" | "paired";

/** Pretend motor boards. Simulator tabs in one browser share them, so two robots can trade. */
const SIM_BOARDS = [
  { id: "5C:F3:70:00:00:0A", name: "HMSoft", rssi: -52 },
  { id: "5C:F3:70:00:00:0B", name: "HMSoft", rssi: -67 },
  { id: "5C:F3:70:00:00:0C", name: "VEXLE2", rssi: -81 },
] as const;
const SIM_OWNERS_KEY = "kevin.sim.boards";

function simOwners(): Record<string, string> {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(SIM_OWNERS_KEY) ?? "{}");
    return typeof value === "object" && value !== null ? (value as Record<string, string>) : {};
  } catch {
    return {};
  }
}

/** robotId takes boardId and lets go of whatever it held; a null boardId only lets go. */
function setSimOwner(boardId: string | null, robotId: string) {
  const owners = simOwners();
  for (const [id, owner] of Object.entries(owners)) if (owner === robotId) delete owners[id];
  if (boardId) owners[boardId] = robotId;
  try {
    window.localStorage.setItem(SIM_OWNERS_KEY, JSON.stringify(owners));
  } catch {
    // Storage off: the pretend board still works in this tab.
  }
}

function heldBy(robotId: string): string | null {
  return Object.entries(simOwners()).find(([, owner]) => owner === robotId)?.[0] ?? null;
}

function headingOf(value: number): number {
  return ((value % 360) + 360) % 360;
}

export function Simulator() {
  const [status, setStatus] = useState<Status>("booting");
  const [message, setMessage] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [robotId, setRobotId] = useState<string | null>(null);
  const [link, setLink] = useState<"waiting" | "live">("waiting");
  const [motors, setMotors] = useState({ l: 0, r: 0, watchdog: false });
  const [quality, setQuality] = useState<QualityLevel>("thumb");
  const [facing, setFacing] = useState<CameraFacing>("back");
  const [micOn, setMicOn] = useState(true);
  const [torchOn, setTorchOn] = useState(false);
  const torchRef = useRef(false);
  const [preview, setPreview] = useState<MediaStream | null>(null);
  const clientRef = useRef<ReturnType<typeof createSimulatorClient>>(null);
  const endpointRef = useRef<RobotEndpoint | null>(null);
  const previewRef = useRef<MediaStream | null>(null);
  const motorsRef = useRef({ l: 0, r: 0 });
  const lastDrive = useRef(0);
  const facingRef = useRef<CameraFacing>("back");
  const qualityRef = useRef<QualityLevel>("thumb");
  const micRef = useRef(true);
  const audioRef = useRef<HTMLAudioElement>(null);
  const boardRef = useRef({ manual: false, searchUntil: 0 });
  const pilotRef = useRef(new SimPilot());
  const poseRef = useRef<SimPose>({ ...SIM_START });
  /** A pretend model: how far it sees free ground. null: an app without one. */
  const [ahead, setAhead] = useState<number | null>(null);
  const aheadRef = useRef<number | null>(null);
  aheadRef.current = ahead;
  const eyesRef = useRef<{ use: EyeUse; heightCm: number }>({ use: "watch", heightCm: 20 });
  const switchRef = useRef<(facing: CameraFacing) => Promise<void>>(async () => undefined);

  useEffect(() => {
    const supabase = createSimulatorClient();
    clientRef.current = supabase;
    if (!supabase) {
      setStatus("config");
      return;
    }
    const client = supabase;
    let stopped = false;
    let timer = 0;

    async function refresh() {
      const { data, error } = await client.rpc("register_device", { p_name: "Kevin" });
      if (stopped) return;
      const row = data?.[0];
      if (error || !row) {
        console.error("register_device failed", error);
        setMessage("I couldn't check in. I'll try again.");
        return;
      }
      setRobotId(row.robot_id);
      setCode(row.pair_code);
      setStatus(row.paired ? "paired" : "code");
    }

    async function boot() {
      const existing = await client.auth.getSession();
      if (!existing.data.session) {
        const { error } = await client.auth.signInAnonymously();
        if (error) {
          console.error("anonymous sign-in failed", error);
          if (!stopped) {
            setStatus("error");
            setMessage(
              "Anonymous sign-in is turned off, or CAPTCHA is on. Leave CAPTCHA off so a phone can sign in.",
            );
          }
          return;
        }
      }
      await refresh();
      timer = window.setInterval(() => {
        void refresh();
      }, 5000);
    }

    void boot();
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    const supabase = clientRef.current;
    if (status !== "paired" || !robotId || !supabase) return;
    const id = robotId;
    let stopped = false;
    const endpoint = new RobotEndpoint({
      signaling: openRobotChannel(supabase, robotId, {
        role: "robot",
        appVersion: "web-simulator",
      }),
      iceServers: async () => {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (!token) throw new Error("The simulator session went missing.");
        return fetchIceServers(token);
      },
      localTracks: async () => {
        const live = previewRef.current?.getTracks().filter((track) => track.readyState === "live") ?? [];
        if (live.some((track) => track.kind === "video")) return live;
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: { facingMode: facingRef.current === "front" ? "user" : "environment" },
        });
        stream.getAudioTracks().forEach((track) => {
          track.enabled = micRef.current;
        });
        previewRef.current = stream;
        setPreview(stream);
        return stream.getTracks();
      },
      onCommand: (command: OperatorCommand) => {
        if (stopped) return;
        const before = pilotRef.current.status.rev;
        pilotRef.current.command(command, Date.now(), poseRef.current);
        const auto = pilotRef.current.status;
        if (auto.rev !== before || command.t === "auto") endpoint.send({ t: "auto", auto });
        // Letting go of the controls does not stop a robot that drives itself.
        if (command.t === "stop" && command.soft && auto.mode === "auto") return;
        if (command.t === "eye") {
          if (command.use) eyesRef.current.use = command.use;
          if (command.heightCm !== undefined) eyesRef.current.heightCm = command.heightCm;
        }
        if (command.t === "board") {
          const owner = simOwners()[command.id];
          if (owner && owner !== id) return;
          setSimOwner(command.id, id);
          boardRef.current = { manual: false, searchUntil: 0 };
          return;
        }
        if (command.t === "board_search") {
          boardRef.current = { ...boardRef.current, searchUntil: Date.now() + 40_000 };
          return;
        }
        if (command.t === "board_release") {
          setSimOwner(null, id);
          motorsRef.current = { l: 0, r: 0 };
          boardRef.current = { manual: true, searchUntil: 0 };
          return;
        }
        if (command.t === "drive") {
          lastDrive.current = Date.now();
          motorsRef.current = { l: command.l, r: command.r };
          setMotors({ l: command.l, r: command.r, watchdog: false });
        } else if (command.t === "stop") {
          motorsRef.current = { l: 0, r: 0 };
          setMotors({ l: 0, r: 0, watchdog: false });
        } else if (command.t === "cam") {
          void switchRef.current(command.facing);
        } else if (command.t === "quality") {
          qualityRef.current = command.level;
          setQuality(command.level);
        } else if (command.t === "mic") {
          micRef.current = command.on;
          setMicOn(command.on);
          endpoint.setMicEnabled(command.on);
        } else if (command.t === "torch") {
          torchRef.current = command.on;
          setTorchOn(command.on);
        } else if (command.t === "ping") {
          endpoint.send({ t: "pong", ts: command.ts });
        }
      },
      onAudio: (stream) => {
        const audio = audioRef.current;
        if (!audio) return;
        audio.srcObject = stream;
        if (stream) void audio.play().catch(() => undefined);
      },
      onLink: (next) => {
        if (!stopped) setLink(next);
      },
      onError: (text, error) => {
        console.error(text, error);
        if (!stopped) setMessage(text);
      },
    });
    endpointRef.current = endpoint;
    endpoint.start();

    let lastStep = Date.now();
    const watchdog = window.setInterval(() => {
      // Here and not once a second with the telemetry: steering needs a fresh position.
      const now = Date.now();
      poseRef.current = stepPose(poseRef.current, motorsRef.current.l, motorsRef.current.r, (now - lastStep) / 1000);
      lastStep = now;
      const pilot = pilotRef.current;
      const before = pilot.status;
      const brake = eyesRef.current.use === "brake" ? aheadRef.current : null;
      const auto = pilot.tick(now, poseRef.current, brake);
      if (pilot.status.rev !== before.rev) endpoint.send({ t: "auto", auto: pilot.status });
      if (auto) {
        motorsRef.current = auto;
        setMotors({ ...auto, watchdog: false });
        return;
      }
      if (before.mode === "auto") {
        motorsRef.current = { l: 0, r: 0 };
        setMotors({ l: 0, r: 0, watchdog: false });
        return;
      }
      const current = motorsRef.current;
      if (
        (current.l !== 0 || current.r !== 0) &&
        Date.now() - lastDrive.current > DRIVE_WATCHDOG_MS
      ) {
        motorsRef.current = { l: 0, r: 0 };
        setMotors({ l: 0, r: 0, watchdog: true });
      }
    }, 100);

    function simBoard() {
      let held = heldBy(id);
      const owners = simOwners();
      const free = SIM_BOARDS.filter((board) => !owners[board.id]);
      // Like the phone: a robot that wasn't released joins a free board on its own.
      if (!held && !boardRef.current.manual && free[0]) {
        setSimOwner(free[0].id, id);
        held = free[0].id;
      }
      const searching = Date.now() < boardRef.current.searchUntil;
      const nearby = free
        .filter((board) => board.id !== held)
        .map((board) => ({ ...board, known: !held && !boardRef.current.manual }));
      const board = SIM_BOARDS.find((item) => item.id === held);
      if (board) {
        return {
          ble: "connected" as const,
          rssi: board.rssi,
          profile: "hm10" as const,
          motorMv: 7600,
          name: board.name,
          id: board.id,
          nearby: searching ? nearby : [],
        };
      }
      return { ble: "scanning" as const, rssi: 0, profile: "hm10" as const, motorMv: 0, manual: boardRef.current.manual, nearby };
    }

    const startedAt = Date.now();
    const telemetry = window.setInterval(() => {
      const now = Date.now();
      const current = motorsRef.current;
      const pose = poseRef.current;
      void (async () => {
        const stats = await endpoint.readVideoStats();
        const nav = navigator as Navigator & {
          getBattery?: () => Promise<{ level: number; charging: boolean }>;
        };
        let battery = 80;
        let charging = false;
        if (nav.getBattery) {
          try {
            const pack = await nav.getBattery();
            battery = Math.round(pack.level * 100);
            charging = pack.charging;
          } catch (error) {
            console.error("battery read failed", error);
          }
        }
        const speed = (Math.abs(current.l + current.r) / 200) * 1.4;
        endpoint.send({
          t: "telemetry",
          ts: now,
          gps: {
            lat: pose.lat,
            lon: pose.lon,
            alt: 140,
            acc: 4,
            speed,
            bearing: headingOf(pose.headingDeg),
            sats: 11,
            fix: true,
          },
          motion: {
            heading: headingOf(pose.headingDeg),
            pitch: 0,
            roll: 0,
            bump: false,
            flipped: false,
          },
          phone: { battery, charging, batteryTempC: 31, thermal: "none" },
          net: { type: "WIFI", signalDbm: -48, level: 4, operator: "simulator" },
          env: { lux: 12000, pressureHpa: 1012 },
          board: simBoard(),
          media: {
            cam: facingRef.current,
            quality: qualityRef.current,
            mic: micRef.current,
            torch: torchRef.current,
            rttMs: stats.rttMs,
            bitrateKbps: stats.bitrateKbps,
            fps: stats.fps,
            width: stats.width,
            height: stats.height,
            lossPct: stats.lossPct,
          },
          auto: pilotRef.current.status,
          ...(aheadRef.current === null
            ? {}
            : {
                view: {
                  eye: "simulator",
                  ...eyesRef.current,
                  costMs: 60,
                  everyMs: 200,
                  left: 8,
                  center: aheadRef.current,
                  right: 8,
                },
              }),
          uptimeS: Math.round((now - startedAt) / 1000),
        });
      })();
    }, TELEMETRY_MS);

    return () => {
      stopped = true;
      window.clearInterval(watchdog);
      window.clearInterval(telemetry);
      endpoint.close();
      endpointRef.current = null;
      setLink("waiting");
    };
  }, [robotId, status]);

  async function switchCamera(next: CameraFacing) {
    facingRef.current = next;
    setFacing(next);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: next === "front" ? "user" : "environment" },
      });
      const track = stream.getVideoTracks()[0];
      if (!track) throw new Error("no video track");
      await endpointRef.current?.replaceVideo(track);
      const audio = previewRef.current?.getAudioTracks() ?? [];
      const combined = new MediaStream([...audio, track]);
      previewRef.current = combined;
      setPreview(combined);
    } catch (error) {
      console.error("camera switch failed", error);
      setMessage("This browser only has one camera. I'm still using it.");
    }
  }
  switchRef.current = switchCamera;

  function sendEvent(kind: EventKind) {
    endpointRef.current?.send({ t: "event", kind });
  }

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader
        action={
          <Link href="/app" className="border-2 border-cream px-3 py-1.5 text-sm font-semibold">
            Mission control
          </Link>
        }
      />
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 py-8">
        <p className="font-display text-sm font-semibold uppercase tracking-[0.18em] text-field">
          Dev only
        </p>
        <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight">I am the phone.</h1>
        <p className="mt-3 max-w-xl text-lg">
          Sign in on mission control in this same browser and type the code. This tab keeps its
          own robot session, so it will not kick you out.
        </p>
        {message ? (
          <p className="mt-4 border-2 border-ink bg-rust px-3 py-2" role="alert">
            {message}
          </p>
        ) : null}
        {status === "config" ? (
          <p className="mt-4 border-2 border-ink bg-cream px-3 py-2" role="status">
            {loginErrors.config}
          </p>
        ) : null}
        {status === "booting" ? <p className="mt-6 text-lg">Waking up.</p> : null}
        {status === "code" ? (
          <section className="mt-6 border-2 border-ink bg-cream p-6">
            <h2 className="font-display text-2xl font-semibold">Pairing code</h2>
            <p className="mt-4 text-center font-display text-5xl font-semibold tracking-[0.3em]">
              {code ?? "······"}
            </p>
            <p className="mt-4 text-sm">It lasts 15 minutes. I ask for a new one when it expires.</p>
          </section>
        ) : null}
        {status === "paired" ? (
          <section className="mt-6 space-y-4">
            <label className="flex flex-wrap items-center gap-2 text-sm font-semibold">
              My eyes
              <select
                className="min-h-11 border-2 border-ink bg-cream px-2 text-base"
                value={ahead === null ? "none" : String(ahead)}
                onChange={(event) => setAhead(event.target.value === "none" ? null : Number(event.target.value))}
              >
                <option value="none">No model</option>
                <option value="8">Free path</option>
                <option value="1.5">Something 1.5 m ahead</option>
                <option value="0.5">Something 0.5 m ahead</option>
              </select>
            </label>
            <div className="border-2 border-ink bg-ink">
              <div className="aspect-video">
                {preview ? (
                  <RobotVideo stream={preview} muted className="h-full w-full object-cover" />
                ) : (
                  <p className="flex h-full items-center justify-center text-cream">
                    Camera opens when an operator calls.
                  </p>
                )}
              </div>
            </div>
            <div className="border-2 border-ink bg-cream p-4">
              <p className="text-sm font-semibold">{link === "live" ? "Operator on the line" : "Waiting for an operator"}</p>
              <p className="mt-3 font-display text-4xl font-semibold">
                L {motors.l} · R {motors.r}
              </p>
              {motors.watchdog ? (
                <p className="mt-2 text-sm" role="status">
                  Motors stopped. No drive command for half a second.
                </p>
              ) : null}
              <p className="mt-3 text-sm">
                Camera {facing} · {quality} · mic {micOn ? "on" : "off"} · light {torchOn ? "on" : "off"}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="border-2 border-ink bg-cream px-3 py-2 font-display text-sm font-semibold" onClick={() => sendEvent("bump")}>
                Simulate bump
              </button>
              <button type="button" className="border-2 border-ink bg-cream px-3 py-2 font-display text-sm font-semibold" onClick={() => sendEvent("flipped")}>
                Simulate flip
              </button>
              <button type="button" className="border-2 border-ink bg-cream px-3 py-2 font-display text-sm font-semibold" onClick={() => sendEvent("ble_lost")}>
                Simulate BLE lost
              </button>
            </div>
          </section>
        ) : null}
        <audio ref={audioRef} autoPlay className="hidden" />
      </main>
    </div>
  );
}
