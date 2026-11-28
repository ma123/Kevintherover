"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { signOut } from "@/app/app/actions";
import { SiteHeader } from "@/components/SiteHeader";
import { AddRobotForm, RobotTools } from "@/components/mission/Garage";
import { Joystick } from "@/components/mission/Joystick";
import { RobotVideo } from "@/components/mission/RobotVideo";
import { TelemetryPanel } from "@/components/mission/TelemetryPanel";
import { useDriveInput } from "@/hooks/useDriveInput";
import { useFleet } from "@/hooks/useFleet";
import type { DriveCommandValue, Stick } from "@/lib/drive";
import { formatWhen } from "@/lib/format";
import { metersBetween } from "@/lib/sim-motion";
import { eventCopy, type CameraFacing } from "@/lib/protocol";
import type { LinkState } from "@/lib/rtc/snapshot";
import type { MapMarker } from "@/components/mission/FleetMap";

const FleetMap = dynamic(
  () => import("@/components/mission/FleetMap").then((mod) => mod.FleetMap),
  {
    ssr: false,
    loading: () => <div className="h-64 border-2 border-ink bg-cream lg:h-72" />,
  },
);

export type ListedRobot = {
  id: string;
  name: string;
  lastSeenAt: string;
  createdAt: string;
};

const linkLabel: Record<LinkState, string> = {
  offline: "Offline",
  connecting: "Connecting",
  live: "Live",
  reconnecting: "Reconnecting",
};

function dotClass(link: LinkState): string {
  if (link === "live") return "bg-leaf";
  if (link === "connecting" || link === "reconnecting") return "bg-sun";
  return "bg-ink/30";
}

export function MissionControl({
  robots,
  email,
  loadError = null,
}: {
  robots: ListedRobot[];
  email: string | null;
  loadError?: string | null;
}) {
  const ids = useMemo(() => robots.map((robot) => robot.id), [robots]);
  const fleet = useFleet(ids);
  const snapshots = fleet.snapshots;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [limitPct, setLimitPct] = useState(50);
  const [stick, setStick] = useState<Stick | null>(null);
  const [wheels, setWheels] = useState<DriveCommandValue>({ l: 0, r: 0 });
  const [hear, setHear] = useState(false);
  const [facing, setFacing] = useState<CameraFacing>("back");
  const [talking, setTalking] = useState(false);
  const [talkError, setTalkError] = useState<string | null>(null);
  const [micTrack, setMicTrack] = useState<MediaStreamTrack | null>(null);
  const [trails, setTrails] = useState<Record<string, [number, number][]>>({});

  const selected = robots.find((robot) => robot.id === selectedId) ?? null;
  const selectedSnap = selectedId ? snapshots.get(selectedId) : undefined;

  useEffect(() => {
    if (selectedId && !robots.some((robot) => robot.id === selectedId)) {
      setSelectedId(null);
    }
  }, [robots, selectedId]);

  useEffect(() => {
    const gps = selectedSnap?.telemetry?.gps;
    if (!selectedId || !gps?.fix) return;
    setTrails((current) => {
      const trail = current[selectedId] ?? [];
      const last = trail[trail.length - 1];
      const point = { lat: gps.lat, lon: gps.lon };
      if (last && metersBetween({ lat: last[0], lon: last[1] }, point) < 3) return current;
      const next = [...trail, [gps.lat, gps.lon] as [number, number]];
      if (next.length > 500) next.shift();
      return { ...current, [selectedId]: next };
    });
  }, [selectedId, selectedSnap?.telemetry]);

  function choose(id: string) {
    setSelectedId(id);
    setHear(false);
    fleet.select(id);
    fleet.setHear(false);
  }

  async function holdTalk(down: boolean) {
    if (!selectedId) return;
    if (down && !micTrack) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const track = stream.getAudioTracks()[0] ?? null;
        if (!track) throw new Error("no audio track");
        setMicTrack(track);
        await fleet.attachMic(track);
        setTalkError(null);
      } catch (error) {
        console.error("microphone permission failed", error);
        setTalkError("I need the microphone to talk. Allow it and hold the button again.");
        setTalking(false);
        fleet.setPtt(false);
        return;
      }
    }
    setTalking(down);
    fleet.setPtt(down);
  }

  const talkRef = useRef(holdTalk);
  talkRef.current = holdTalk;
  useEffect(() => {
    function typing(target: EventTarget | null) {
      return target instanceof HTMLElement && (target.tagName === "INPUT" || target.tagName === "TEXTAREA");
    }
    function down(event: KeyboardEvent) {
      if (event.repeat || event.key.toLowerCase() !== "t" || typing(event.target)) return;
      event.preventDefault();
      void talkRef.current(true);
    }
    function up(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== "t") return;
      void talkRef.current(false);
    }
    function release() {
      void talkRef.current(false);
    }
    function onVisibility() {
      if (document.hidden) release();
    }
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", release);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", release);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  useDriveInput({
    limitPct,
    stick,
    onDrive(value) {
      fleet.drive(value);
      setWheels((current) => (current.l === value.l && current.r === value.r ? current : value));
    },
    onStop() {
      fleet.stopSelected();
      setWheels((current) => (current.l === 0 && current.r === 0 ? current : { l: 0, r: 0 }));
    },
    onStopAll() {
      fleet.stopAll();
      setWheels({ l: 0, r: 0 });
    },
  });

  const markers: MapMarker[] = robots.flatMap((robot) => {
    const snap = snapshots.get(robot.id);
    const gps = snap?.telemetry?.gps;
    if (!gps?.fix) return [];
    const heading =
      gps.speed > 0.3 ? gps.bearing : (snap?.telemetry?.motion?.heading ?? gps.bearing);
    return [
      {
        id: robot.id,
        name: robot.name,
        lat: gps.lat,
        lon: gps.lon,
        heading,
        selected: robot.id === selectedId,
        online: snap?.online ?? false,
      },
    ];
  });

  const notice = selectedSnap?.event ? eventCopy(selectedSnap.event.kind) : null;

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader
        wide
        action={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                fleet.stopAll();
                setWheels({ l: 0, r: 0 });
              }}
              className="border-2 border-ink bg-[#9f1d1d] px-3 py-1.5 font-display text-sm font-semibold tracking-wide text-cream"
            >
              STOP ALL
            </button>
            <form action={signOut}>
              <button
                type="submit"
                className="border-2 border-cream px-3 py-1.5 text-sm font-semibold text-cream"
              >
                Sign out
              </button>
            </form>
          </div>
        }
      />
      <main className="mx-auto w-full max-w-6xl flex-1 px-3 py-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h1 className="font-display text-3xl font-semibold tracking-tight">Mission control</h1>
            {email ? <p className="mt-1 text-sm">Signed in as {email}</p> : null}
          </div>
          <p className="text-sm">Esc stops every robot. Space stops the one on stage.</p>
        </div>
        {loadError ? (
          <p className="mt-3 border-2 border-ink bg-rust px-3 py-2" role="alert">
            {loadError}
          </p>
        ) : null}
        {fleet.banner ? (
          <p className="mt-3 border-2 border-ink bg-rust px-3 py-2" role="alert">
            {fleet.banner}
          </p>
        ) : null}
        {talkError ? (
          <p className="mt-3 border-2 border-ink bg-rust px-3 py-2" role="alert">
            {talkError}
          </p>
        ) : null}

        <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.8fr)]">
          <section className="border-2 border-ink bg-cream">
            <div className="relative aspect-video bg-ink">
              {selectedSnap?.stream ? (
                <RobotVideo
                  stream={selectedSnap.stream}
                  muted={!hear}
                  className="h-full w-full object-cover"
                />
              ) : (
                <p className="absolute left-3 right-24 top-3 text-sm text-cream">
                  {selected
                    ? "No picture yet. If Kevin is awake, the cheap camera is on its way."
                    : "Pick a robot. The others stay in the cheap seats."}
                </p>
              )}
              <div className="absolute bottom-3 right-3">
                <Joystick onChange={setStick} />
              </div>
            </div>
            <div className="space-y-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-2xl font-semibold">
                  {selected ? selected.name : "Nobody on stage"}
                </h2>
                {selectedSnap ? (
                  <span className="inline-flex items-center gap-2 text-sm font-semibold">
                    <span className={`h-2.5 w-2.5 rounded-full ${dotClass(selectedSnap.link)}`} />
                    {linkLabel[selectedSnap.link]}
                  </span>
                ) : null}
              </div>
              {notice ? (
                <p className="border-2 border-ink bg-sun px-3 py-2" role="status">
                  {notice}
                </p>
              ) : null}
              <p className="font-display text-sm">
                Wheels L {wheels.l} · R {wheels.r}
              </p>
              <label className="block text-sm font-semibold" htmlFor="speed-limit">
                Speed limit {limitPct}%
              </label>
              <input
                id="speed-limit"
                type="range"
                min={0}
                max={100}
                value={limitPct}
                onChange={(event) => setLimitPct(Number(event.target.value))}
                className="w-full accent-field"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="border-2 border-ink bg-cream px-3 py-2 font-display text-sm font-semibold"
                  onClick={() => {
                    const next = facing === "back" ? "front" : "back";
                    setFacing(next);
                    fleet.setFacing(next);
                  }}
                  disabled={!selected}
                >
                  Camera {facing}
                </button>
                <button
                  type="button"
                  className="border-2 border-ink bg-cream px-3 py-2 font-display text-sm font-semibold"
                  onClick={() => {
                    const next = !hear;
                    setHear(next);
                    fleet.setHear(next);
                  }}
                  disabled={!selected}
                >
                  {hear ? "Mute Kevin" : "Unmute Kevin"}
                </button>
                <button
                  type="button"
                  className="border-2 border-ink bg-sun px-3 py-2 font-display text-sm font-semibold disabled:opacity-60"
                  disabled={!selected}
                  onPointerDown={() => void holdTalk(true)}
                  onPointerUp={() => void holdTalk(false)}
                  onPointerLeave={() => {
                    if (talking) void holdTalk(false);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === " " || event.key === "Enter") void holdTalk(true);
                  }}
                  onKeyUp={(event) => {
                    if (event.key === " " || event.key === "Enter") void holdTalk(false);
                  }}
                >
                  {talking ? "Talking..." : "Hold to talk"}
                </button>
              </div>
              <p className="text-sm">
                WASD or arrows to drive. Shift boosts. A gamepad stick works too, and A stops.
                Hold T to talk.
              </p>
              {selected ? <RobotTools id={selected.id} name={selected.name} /> : null}
            </div>
          </section>

          <div className="grid content-start gap-3">
            <FleetMap markers={markers} trail={selectedId ? (trails[selectedId] ?? []) : []} />
            <TelemetryPanel
              telemetry={selectedSnap?.telemetry ?? null}
              pingMs={selectedSnap?.pingMs ?? null}
            />
          </div>
        </div>

        <section className="mt-4">
          <h2 className="font-display text-xl font-semibold">The fleet</h2>
          {robots.length === 0 ? (
            <p className="mt-3 border-2 border-dashed border-ink p-4 text-lg">
              No robots yet. When a phone shows a code, type it here.
            </p>
          ) : (
            <ul className="mt-3 flex gap-3 overflow-x-auto pb-2">
              {robots.map((robot) => {
                const snap = snapshots.get(robot.id);
                const link = snap?.link ?? "offline";
                const phone = snap?.telemetry?.phone;
                const board = snap?.telemetry?.board;
                const net = snap?.telemetry?.net;
                const gps = snap?.telemetry?.gps;
                const pressed = robot.id === selectedId;
                return (
                  <li key={robot.id} className="w-64 shrink-0">
                    <button
                      type="button"
                      onClick={() => choose(robot.id)}
                      aria-pressed={pressed}
                      className={`w-full border-2 bg-cream p-3 text-left ${pressed ? "border-sun" : "border-ink"}`}
                    >
                      <div className="relative aspect-video bg-ink">
                        {snap?.stream ? (
                          <RobotVideo
                            stream={snap.stream}
                            muted
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span className="flex h-full items-center justify-center px-2 text-center text-sm text-cream">
                            {link === "offline" ? "Asleep" : "No picture"}
                          </span>
                        )}
                      </div>
                      <span className="mt-2 flex items-center justify-between gap-2">
                        <span className="font-display text-lg font-semibold">{robot.name}</span>
                        <span className={`h-2.5 w-2.5 rounded-full ${dotClass(link)}`} />
                      </span>
                      <span className="mt-1 block text-xs">
                        {link === "offline"
                          ? `Last seen ${formatWhen(robot.lastSeenAt)}`
                          : linkLabel[link]}
                      </span>
                      <span className="mt-2 grid grid-cols-2 gap-x-2 text-xs">
                        <span>Phone {phone ? `${Math.round(phone.battery)}%` : "—"}</span>
                        <span>Motors {board ? `${(board.motorMv / 1000).toFixed(1)} V` : "—"}</span>
                        <span>Signal {net ? `${net.signalDbm} dBm` : "—"}</span>
                        <span>BLE {board?.ble ?? "—"}</span>
                        <span>GPS {gps ? (gps.fix ? "fix" : "no fix") : "—"}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="mt-3 max-w-md">
            <AddRobotForm />
          </div>
        </section>
      </main>
    </div>
  );
}
