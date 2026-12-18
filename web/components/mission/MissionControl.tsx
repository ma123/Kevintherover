"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { setRobotMode, signOut } from "@/app/app/actions";
import { SiteHeader } from "@/components/SiteHeader";
import { AddRobotForm, RobotTools } from "@/components/mission/Garage";
import { Joystick } from "@/components/mission/Joystick";
import { RobotLogs } from "@/components/mission/RobotLogs";
import { RobotEyes, ViewStrip } from "@/components/mission/RobotEyes";
import { RoutePlanner } from "@/components/mission/RoutePlanner";
import { RobotVideo } from "@/components/mission/RobotVideo";
import { AutoPanel, ModeBadge } from "@/components/mission/AutoPanel";
import { BoardPicker } from "@/components/mission/BoardPicker";
import { CameraEvents } from "@/components/mission/CameraEvents";
import { FleetOverview } from "@/components/mission/FleetOverview";
import { TelemetryPanel } from "@/components/mission/TelemetryPanel";
import { useDriveInput } from "@/hooks/useDriveInput";
import { useStageZoom } from "@/hooks/useStageZoom";
import { RELEASE_GAP_MS, type BoardPlan, type RobotBoards } from "@/lib/boards";
import { useFleet } from "@/hooks/useFleet";
import type { DriveCommandValue, Stick } from "@/lib/drive";
import { formatWhen } from "@/lib/format";
import { metersBetween } from "@/lib/sim-motion";
import { MISSION_M, missionPercent } from "@/lib/trips";
import { zoomLabel, zoomTransform } from "@/lib/zoom";
import { eventCopy, ROBOT_MODES, type CameraFacing, type PowerCommand, type RobotMode } from "@/lib/protocol";
import type { ConnectionSnapshot, LinkState } from "@/lib/rtc/snapshot";
import {
  clampSpeedLimit,
  kmh,
  motorTone,
  phoneBatteryTone,
  roundTrip,
  rttTone,
  trailMeters,
  volts,
  type Tone,
} from "@/lib/telemetry-view";
import type { MapMarker } from "@/components/mission/FleetMap";
import { ROUTE_MAX_POINTS, type RoutePoint } from "@/lib/route";

const NO_POINTS: RoutePoint[] = [];

const FleetMap = dynamic(
  () => import("@/components/mission/FleetMap").then((mod) => mod.FleetMap),
  {
    ssr: false,
    loading: () => <div className="h-56 bg-cream lg:h-64" />,
  },
);

export type ListedRobot = {
  id: string;
  name: string;
  lastSeenAt: string;
  createdAt: string;
  mode: RobotMode;
};

const linkLabel: Record<LinkState, string> = {
  offline: "Asleep",
  connecting: "Connecting",
  live: "Live",
  reconnecting: "Reconnecting",
  busy: "Busy elsewhere",
};

/** The tile and badge text. A robot on standby is in the channel, so it is not "Asleep". */
function statusLabel(snap: ConnectionSnapshot | undefined): string {
  if (snap?.standby) return "Standby";
  return linkLabel[snap?.link ?? "offline"];
}

/** How long a power button shows "Waking…" and friends before giving up on an answer. */
const POWER_NOTE_MS = 15_000;

function dotClass(link: LinkState): string {
  if (link === "live") return "bg-mint";
  if (link === "connecting" || link === "reconnecting") return "bg-sun";
  return "bg-ink/30";
}

const hudTone: Record<Tone, string> = {
  ok: "bg-ink/80 text-cream",
  warn: "border-2 border-ink bg-sun text-ink",
  bad: "border-2 border-ink bg-rust text-ink",
};

const SPEED_KEY = "kevin.speedLimit";
/** After this long without talking, the microphone is released, so the browser's mic light goes off. */
const MIC_IDLE_MS = 15_000;
/** How long the light switch shows what was asked before telemetry (about 1 Hz) has the say. */
const LAMP_PENDING_MS = 2_500;

function readSpeedLimit(): number {
  try {
    return clampSpeedLimit(window.localStorage.getItem(SPEED_KEY));
  } catch {
    return 50;
  }
}

export function MissionControl({
  robots,
  email,
  loadError = null,
  bestDistanceM = null,
}: {
  robots: ListedRobot[];
  email: string | null;
  loadError?: string | null;
  /** Longest trip so far, in metres; null when there is nothing to show yet. */
  bestDistanceM?: number | null;
}) {
  const ids = useMemo(() => robots.map((robot) => robot.id), [robots]);
  const fleet = useFleet(ids);
  const snapshots = fleet.snapshots;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  /** Points on the map for each robot, and whether the map takes new ones. */
  const [routes, setRoutes] = useState<Record<string, RoutePoint[]>>({});
  const [planning, setPlanning] = useState(false);
  const [limitPct, setLimitPct] = useState(50);
  const [stick, setStick] = useState<Stick | null>(null);
  const [wheels, setWheels] = useState<DriveCommandValue>({ l: 0, r: 0 });
  const [hear, setHear] = useState(false);
  const [facings, setFacings] = useState<Record<string, CameraFacing>>({});
  /** The lamp each robot was last asked for, and when: shown until telemetry catches up. */
  const [lamps, setLamps] = useState<Record<string, { on: boolean; at: number }>>({});
  const [talking, setTalking] = useState(false);
  const [talkError, setTalkError] = useState<string | null>(null);
  const [micTrack, setMicTrack] = useState<MediaStreamTrack | null>(null);
  const [trails, setTrails] = useState<Record<string, [number, number][]>>({});
  const [stopNote, setStopNote] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [powerNote, setPowerNote] = useState<{ id: string; type: PowerCommand["type"] } | null>(null);
  const [confirmOff, setConfirmOff] = useState(false);
  /** Mode switches made here, ahead of the server list. */
  const [modes, setModes] = useState<Record<string, RobotMode>>({});
  const [modeNote, setModeNote] = useState<{ id: string; text: string } | null>(null);
  const [showTools, setShowTools] = useState(false);
  /** The stage fills the whole screen: for phones in landscape, and for anyone who wants it. */
  const [immersive, setImmersive] = useState(false);
  // Stage: one device big, with its controls. Overview: every camera and robot at once.
  const [view, setView] = useState<"stage" | "overview">("stage");

  const selected = robots.find((robot) => robot.id === selectedId) ?? null;
  const modeOf = (robot: ListedRobot): RobotMode => modes[robot.id] ?? robot.mode;
  const cameraMode = selected ? modeOf(selected) === "camera" : false;
  const selectedSnap = selectedId ? snapshots.get(selectedId) : undefined;
  const liveCount = robots.filter((robot) => snapshots.get(robot.id)?.link === "live").length;
  const standbyCount = robots.filter((robot) => snapshots.get(robot.id)?.standby).length;
  // Awake but not live here: driven from another window, or still connecting. These used
  // to count as asleep.
  const asleepCount = robots.filter((robot) => {
    const snap = snapshots.get(robot.id);
    return !snap?.online && !snap?.standby;
  }).length;
  const elsewhereCount = robots.filter((robot) => snapshots.get(robot.id)?.link === "busy").length;

  useEffect(() => {
    setLimitPct(readSpeedLimit());
  }, []);

  function changeLimit(value: number) {
    const next = clampSpeedLimit(value);
    setLimitPct(next);
    try {
      window.localStorage.setItem(SPEED_KEY, String(next));
    } catch {
      // Private mode or storage off: the limit still works for this visit.
    }
  }

  // With one robot, put it on stage right away.
  useEffect(() => {
    if (selectedId && !robots.some((robot) => robot.id === selectedId)) {
      setSelectedId(null);
      return;
    }
    const only = robots.length === 1 ? robots[0] : undefined;
    if (!selectedId && only) {
      setSelectedId(only.id);
      fleet.select(only.id);
    }
    // fleet is a fresh object each render; select only needs the latest manager.
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  /** Overview: nothing is on stage, so nothing drives and nobody hears the operator. */
  function showOverview() {
    if (view === "overview") return;
    if (talking) void holdTalk(false);
    fleet.stopSelected();
    setWheels({ l: 0, r: 0 });
    setHear(false);
    fleet.setHear(false);
    // Every device sends its small picture; the one that was on stage drops to it too.
    fleet.select(null);
    setView("overview");
  }

  function showStage(id: string | null = selectedId) {
    setView("stage");
    if (id) choose(id);
  }

  function choose(id: string) {
    if (talking) void holdTalk(false);
    const facing = facings[id] ?? "back";
    setSelectedId(id);
    setHear(false);
    // Facing first, so select() sends this robot's own camera, not the last robot's.
    fleet.setFacing(facing);
    fleet.select(id);
    fleet.setHear(false);
  }

  /**
   * Robot or camera. The phone hears it at once over the channel; the row keeps it for
   * restarts. If saving fails, the switch is undone here and on the phone.
   */
  async function switchMode(robot: ListedRobot, mode: RobotMode) {
    const before = modeOf(robot);
    if (before === mode) return;
    if (mode === "camera") setWheels({ l: 0, r: 0 });
    setModes((current) => ({ ...current, [robot.id]: mode }));
    setModeNote(null);
    fleet.mode(robot.id, mode);
    let result: Awaited<ReturnType<typeof setRobotMode>> = null;
    try {
      result = await setRobotMode(robot.id, mode);
    } catch (error) {
      console.error("set robot mode failed", error);
    }
    if (!result?.ok) {
      setModes((current) => ({ ...current, [robot.id]: before }));
      fleet.mode(robot.id, before);
      setModeNote({ id: robot.id, text: result?.message ?? "I couldn't switch the mode. Try again." });
    }
  }

  function sendPower(id: string, type: PowerCommand["type"]) {
    setConfirmOff(false);
    setPowerNote({ id, type });
    fleet.power(id, { type });
  }

  // The note clears once the robot shows the new state, or after a while if it never does.
  useEffect(() => {
    if (!powerNote) return;
    const snap = snapshots.get(powerNote.id);
    const done =
      (powerNote.type === "wake" && snap && !snap.standby && snap.link !== "offline") ||
      (powerNote.type === "standby" && snap?.standby) ||
      (powerNote.type === "off" && snap && !snap.standby && snap.link === "offline");
    if (done) {
      setPowerNote(null);
      return;
    }
    const timer = window.setTimeout(() => setPowerNote(null), POWER_NOTE_MS);
    return () => window.clearTimeout(timer);
  }, [powerNote, snapshots]);

  useEffect(() => {
    setConfirmOff(false);
    setShowTools(false);
  }, [selectedId]);

  const boardRobots: RobotBoards[] = robots.map((robot) => {
    const snap = snapshots.get(robot.id);
    return { id: robot.id, name: robot.name, live: snap?.link === "live", board: snap?.telemetry?.board };
  });

  /** Robots that must let go do so first; the connects follow once the boards advertise again. */
  function runBoardPlan(plan: BoardPlan): boolean {
    if (plan.connect.length === 0) return false;
    if (!plan.connect.every((step) => snapshots.get(step.robotId)?.link === "live")) return false;
    for (const id of plan.release) fleet.releaseBoard(id);
    const connect = () => {
      for (const step of plan.connect) fleet.connectBoard(step.robotId, step.boardId);
    };
    if (plan.release.length > 0) window.setTimeout(connect, RELEASE_GAP_MS);
    else connect();
    return true;
  }

  function stopAll() {
    fleet.stopAll();
    setWheels({ l: 0, r: 0 });
    setStopNote(liveCount === 1 ? "Stopped 1 robot" : `Stopped ${liveCount} robots`);
  }

  useEffect(() => {
    if (!stopNote) return;
    const timer = window.setTimeout(() => setStopNote(null), 2000);
    return () => window.clearTimeout(timer);
  }, [stopNote]);

  /** Whether the talk button or T is held right now, read after an await. */
  const talkHeld = useRef(false);
  /** The microphone request in flight, so a second press does not open a second microphone. */
  const micRequest = useRef<Promise<MediaStreamTrack | null> | null>(null);

  async function holdTalk(down: boolean) {
    if (!selectedId) return;
    talkHeld.current = down;
    if (down && !micTrack) {
      try {
        micRequest.current ??= navigator.mediaDevices
          .getUserMedia({ audio: true })
          .then((stream) => stream.getAudioTracks()[0] ?? null);
        const track = await micRequest.current;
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
      } finally {
        micRequest.current = null;
      }
      // Let go while the browser asked for the microphone (often to click Allow): stay quiet.
      if (!talkHeld.current) return;
    }
    setTalking(down);
    fleet.setPtt(down);
  }

  // Release the microphone after a quiet spell, and always on unmount.
  useEffect(() => {
    if (talking || !micTrack) return;
    const timer = window.setTimeout(() => {
      micTrack.stop();
      void fleet.attachMic(null);
      setMicTrack(null);
    }, MIC_IDLE_MS);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [talking, micTrack]);

  const micRef = useRef<MediaStreamTrack | null>(null);
  micRef.current = micTrack;
  useEffect(() => () => micRef.current?.stop(), []);

  const talkRef = useRef(holdTalk);
  talkRef.current = holdTalk;
  const lightRef = useRef<() => void>(() => undefined);
  useEffect(() => {
    function typing(target: EventTarget | null) {
      return target instanceof HTMLElement && (target.tagName === "INPUT" || target.tagName === "TEXTAREA");
    }
    function down(event: KeyboardEvent) {
      if (!event.repeat && event.key.toLowerCase() === "l" && !typing(event.target)) {
        lightRef.current();
        return;
      }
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
    target: selectedId,
    onDrive(value) {
      // A camera does not drive; the phone ignores it too. Nothing drives from the overview.
      if (cameraMode || view === "overview") return;
      fleet.drive(value);
      setWheels((current) => (current.l === value.l && current.r === value.r ? current : value));
    },
    onStop() {
      fleet.stopSelected();
      setWheels((current) => (current.l === 0 && current.r === 0 ? current : { l: 0, r: 0 }));
    },
    onRelease() {
      fleet.releaseSelected();
      setWheels((current) => (current.l === 0 && current.r === 0 ? current : { l: 0, r: 0 }));
    },
    onStopAll() {
      stopAll();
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

  const telemetry = selectedSnap?.telemetry ?? null;
  const notice = selectedSnap?.event ? eventCopy(selectedSnap.event.kind) : null;
  const facing: CameraFacing =
    telemetry?.media?.cam ?? (selectedId ? (facings[selectedId] ?? "back") : "back");
  const rtt = roundTrip(telemetry, selectedSnap?.pingMs ?? null);
  const trail = selectedId ? (trails[selectedId] ?? []) : [];
  const drivenKm = trailMeters(trail, metersBetween) / 1000;
  const live = selectedSnap?.link === "live";
  const auto = live && !cameraMode ? (selectedSnap?.auto ?? null) : null;
  const route = selectedId ? (routes[selectedId] ?? NO_POINTS) : NO_POINTS;
  // Points move only before he sets off: what is on the map is what he was sent.
  const editing = planning && auto !== null && auto.routes === true && auto.mode !== "auto" && !auto.canResume && selectedSnap?.autoAsk !== "waiting";

  // Left out of telemetry by a phone without a flash.
  const hasLight = telemetry?.media?.torch !== undefined;
  const lampAsk = selectedId ? lamps[selectedId] : undefined;
  const lightOn =
    lampAsk && Date.now() - lampAsk.at < LAMP_PENDING_MS ? lampAsk.on : (telemetry?.media?.torch ?? false);

  function toggleLight() {
    if (!selectedId || !live || !hasLight) return;
    const next = !lightOn;
    setLamps((current) => ({ ...current, [selectedId]: { on: next, at: Date.now() } }));
    fleet.setTorch(next);
  }
  lightRef.current = toggleLight;

  function setCamera(next: CameraFacing) {
    if (!selectedId) return;
    setFacings((current) => ({ ...current, [selectedId]: next }));
    fleet.setFacing(next);
  }

  const zoom = useStageZoom(`${selectedId ?? ""}:${facing}`, Boolean(selectedSnap?.stream));
  const zoomed = zoom.view.z > 1;

  function enterImmersive() {
    setImmersive(true);
    // Real fullscreen hides the browser bars on phones. iPhones don't allow it for a page;
    // there the fixed stage still covers everything but the status bar.
    const root = document.documentElement;
    if (!document.fullscreenElement && root.requestFullscreen) {
      root
        .requestFullscreen({ navigationUI: "hide" })
        .then(() => {
          const orientation = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
          return orientation.lock?.("landscape");
        })
        .catch(() => undefined);
    }
  }

  function leaveImmersive() {
    setImmersive(false);
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  }

  useEffect(() => {
    if (!immersive) return;
    function onFullscreen() {
      if (!document.fullscreenElement) setImmersive(false);
    }
    function onKey(event: KeyboardEvent) {
      // Without real fullscreen, Escape still stops everything (useDriveInput) and also leaves.
      if (event.key === "Escape" && !document.fullscreenElement) setImmersive(false);
    }
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("fullscreenchange", onFullscreen);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("fullscreenchange", onFullscreen);
      window.removeEventListener("keydown", onKey);
    };
  }, [immersive]);

  useEffect(() => {
    if (!selectedSnap?.stream && immersive) leaveImmersive();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSnap?.stream]);

  const zoomButton =
    "flex h-10 w-10 items-center justify-center border-2 border-ink bg-cream font-display text-lg font-semibold text-ink hover:bg-sun disabled:opacity-40";
  const zoomControls = (vertical: boolean) => (
    <div
      role="group"
      aria-label="Camera zoom"
      className={`flex items-center gap-1.5 ${vertical ? "flex-col" : ""}`}
    >
      <button type="button" onClick={zoom.zoomIn} disabled={zoom.view.z >= 4} aria-label="Zoom in" title="Zoom in (+)" className={zoomButton}>
        +
      </button>
      <button
        type="button"
        onClick={zoom.reset}
        disabled={!zoomed}
        aria-label={`Zoom ${zoomLabel(zoom.view.z)}. Reset to the whole picture`}
        title="Whole picture (0, or double-click the video)"
        className="min-w-10 border-2 border-ink bg-ink/80 px-1 py-0.5 text-center text-xs font-semibold tabular-nums text-cream disabled:opacity-100"
      >
        {zoomLabel(zoom.view.z)}
      </button>
      <button type="button" onClick={zoom.zoomOut} disabled={!zoomed} aria-label="Zoom out" title="Zoom out (-)" className={zoomButton}>
        −
      </button>
      <button
        type="button"
        onClick={immersive ? leaveImmersive : enterImmersive}
        aria-label={immersive ? "Leave full screen" : "Full screen"}
        title={immersive ? "Leave full screen" : "Full screen"}
        className={zoomButton}
      >
        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2">
          {immersive ? (
            <path d="M7 2v5H2M11 2v5h5M7 16v-5H2M11 16v-5h5" />
          ) : (
            <path d="M2 7V2h5M16 7V2h-5M2 11v5h5M16 11v5h-5" />
          )}
        </svg>
      </button>
    </div>
  );

  const header = (
    <SiteHeader
      wide
      action={
        <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3">
          {robots.length > 0 ? (
            <span className="hidden items-center gap-2 text-sm sm:inline-flex">
              <span className={`h-2.5 w-2.5 rounded-full border border-ink ${liveCount ? "bg-mint" : "bg-cream/40"}`} />
              {liveCount} live · {elsewhereCount ? `${elsewhereCount} elsewhere · ` : ""}
              {standbyCount ? `${standbyCount} standby · ` : ""}
              {asleepCount} asleep
            </span>
          ) : null}
          {email ? <span className="hidden text-sm text-cream/80 lg:inline">{email}</span> : null}
          {robots.length > 0 ? (
            <button
              type="button"
              onClick={stopAll}
              className={`min-h-11 border-2 border-ink px-4 font-display text-sm font-semibold tracking-wide text-cream ${
                stopNote ? "bg-ink" : "bg-[#9f1d1d] hover:bg-[#7f1717]"
              }`}
              aria-live="polite"
            >
              {stopNote ?? (liveCount > 0 ? `STOP ALL · ${liveCount}` : "STOP ALL")}
            </button>
          ) : null}
          <form action={signOut}>
            <button
              type="submit"
              className="min-h-11 border-2 border-cream px-3 text-sm font-semibold text-cream hover:bg-cream hover:text-ink"
            >
              Sign out
            </button>
          </form>
        </div>
      }
    />
  );

  const alerts = (
    <>
      {loadError ? (
        <p className="border-2 border-ink bg-rust px-3 py-2" role="alert">
          {loadError}
        </p>
      ) : null}
      {fleet.banner ? (
        <p className="border-2 border-ink bg-rust px-3 py-2" role="alert">
          {fleet.banner}
        </p>
      ) : null}
      {talkError ? (
        <p className="border-2 border-ink bg-rust px-3 py-2" role="alert">
          {talkError}
        </p>
      ) : null}
    </>
  );

  return (
    <div className="flex min-h-screen flex-col">
      {header}
      <main id="main" className="mx-auto w-full max-w-[1800px] flex-1 space-y-3 px-3 py-3 sm:px-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="flex items-baseline gap-3">
            <h1 className="font-display text-2xl font-semibold tracking-tight">Mission control</h1>
            {email ? <p className="text-xs text-ink/75 lg:hidden">{email}</p> : null}
          </div>
          {robots.length > 0 ? (
            <div role="group" aria-label="View" className="flex shrink-0 border-2 border-ink">
              {(["stage", "overview"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={view === option}
                  onClick={() => (option === "overview" ? showOverview() : showStage())}
                  className={`min-h-11 px-3 font-display text-sm font-semibold ${
                    option === "overview" ? "border-l-2 border-ink" : ""
                  } ${view === option ? "bg-ink text-cream" : "bg-white/60 hover:bg-sun/40"}`}
                >
                  {option === "stage" ? "Stage" : `Overview · ${robots.length}`}
                </button>
              ))}
            </div>
          ) : null}
          <section aria-label="Fleet" className="order-last flex w-full min-w-0 gap-2 overflow-x-auto pb-1 md:order-none md:w-auto md:flex-1">
            {robots.length === 0 && !adding ? (
              <p className="border-2 border-dashed border-ink px-4 py-2.5 text-sm">
                No robots yet. Press <strong>Add robot</strong> and type the code from the phone.
              </p>
            ) : null}
          {robots.map((robot) => {
            const snap = snapshots.get(robot.id);
            const link = snap?.link ?? "offline";
            const phone = snap?.telemetry?.phone;
            const pressed = robot.id === selectedId && view === "stage";
            return (
              <button
                key={robot.id}
                type="button"
                onClick={() => showStage(robot.id)}
                aria-pressed={pressed}
                className={`flex w-52 shrink-0 items-center gap-2.5 border-2 border-ink p-2 text-left ${
                  pressed ? "bg-ink text-cream shadow-[4px_4px_0_var(--color-sun)]" : "bg-white/60 hover:bg-sun/40"
                }`}
              >
                <span className="relative h-10 w-16 shrink-0 overflow-hidden border-2 border-ink bg-ink">
                  {snap?.stream && !pressed ? (
                    <RobotVideo stream={snap.stream} muted className="h-full w-full object-cover" />
                  ) : (
                    <span className="flex h-full items-center justify-center text-[11px] text-cream/70">
                      {pressed ? "On stage" : statusLabel(snap)}
                    </span>
                  )}
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-2 font-display text-base font-semibold">
                    <span className={`h-2.5 w-2.5 shrink-0 rounded-full border border-ink ${dotClass(link)}`} />
                    <span className="truncate">{robot.name}</span>
                  </span>
                  {/* "Last seen 3 min ago" is computed from the clock, so server and browser can differ by a minute. */}
                  <span className="block truncate text-xs" suppressHydrationWarning>
                    {snap?.standby
                      ? "Standby · wake it from here"
                      : link === "offline"
                        ? `Last seen ${formatWhen(robot.lastSeenAt)}`
                        : `${linkLabel[link]}${phone ? ` · ${Math.round(phone.battery)}%` : ""}`}
                  </span>
                </span>
              </button>
            );
          })}
          </section>
          {bestDistanceM !== null ? (
            <Link
              href="/app/trips"
              title="Longest trip so far, against the 3.9 km crossing. Opens Trips."
              className="inline-flex min-h-11 shrink-0 items-center gap-2.5 border-2 border-ink bg-cream px-3 hover:bg-sun/40"
            >
              <span className="text-left leading-tight">
                <span className="block text-[11px] font-semibold uppercase tracking-[0.1em]">Best of the crossing</span>
                <span className="font-display text-sm font-semibold tabular-nums">
                  {(bestDistanceM / 1000).toFixed(2)} / {(MISSION_M / 1000).toFixed(1)} km
                </span>
              </span>
              <span className="hidden h-2.5 w-16 border-2 border-ink bg-white/60 sm:block" aria-hidden="true">
                <span className="block h-full bg-field" style={{ width: `${missionPercent(bestDistanceM)}%` }} />
              </span>
              <span className="text-sm font-semibold underline underline-offset-2">Trips</span>
            </Link>
          ) : null}
          <button
            type="button"
            onClick={() => setAdding((open) => !open)}
            aria-expanded={adding}
            aria-controls="add-robot"
            className="ml-auto inline-flex min-h-11 shrink-0 items-center gap-2 border-2 border-ink bg-sun px-4 font-display text-sm font-semibold hover:bg-ink hover:text-cream md:ml-0"
          >
            <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
              <path d={adding ? "M3 3l10 10M13 3L3 13" : "M8 2v12M2 8h12"} stroke="currentColor" strokeWidth="2.5" />
            </svg>
            {adding ? "Close" : "Add robot"}
          </button>
        </div>

        {adding ? (
          <section
            id="add-robot"
            aria-labelledby="add-robot-title"
            className="grid items-center gap-8 border-2 border-ink bg-cream p-5 sm:p-8 md:grid-cols-[1.4fr_1fr]"
          >
            <div className="space-y-5">
              <div>
                <h2
                  id="add-robot-title"
                  className="font-display text-3xl font-semibold leading-none tracking-tight md:text-4xl"
                >
                  Add robot
                </h2>
                <p className="mt-3 max-w-lg text-lg leading-relaxed">
                  Wake an old Android phone, and its picture, map, and telemetry show up here.
                </p>
              </div>
              <ol className="space-y-2">
                {[
                  ["Install the Kevin app", "on an Android 8 or newer phone with a camera, microphone, and Bluetooth."],
                  ["Open it.", "The face wakes up and shows a 6-character code. It lasts 15 minutes."],
                  ["Type the code below.", "The phone becomes yours."],
                ].map(([title, body], index) => (
                  <li
                    key={title}
                    className={`flex items-start gap-3 border-2 border-ink px-4 py-3 ${index === 2 ? "bg-sun" : "bg-white/60"}`}
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink font-display font-semibold text-cream">
                      {index + 1}
                    </span>
                    <span>
                      <strong>{title}</strong> {body}
                    </span>
                  </li>
                ))}
              </ol>
              <AddRobotForm hero onPaired={() => setAdding(false)} />
            </div>
            <div
              className="mx-auto hidden w-56 rounded-[28px] border-[3px] border-ink bg-ink px-3 pb-6 pt-4 shadow-[8px_8px_0_var(--color-field)] md:block"
              aria-hidden="true"
            >
              <div className="flex h-80 flex-col items-center justify-center gap-6 rounded-2xl bg-mint">
                <svg width="110" height="64" viewBox="0 0 120 70">
                  <rect x="28" y="6" width="14" height="24" rx="5" fill="#141414" />
                  <rect x="78" y="6" width="14" height="24" rx="5" fill="#141414" />
                  <path d="M30 46 Q60 70 90 46" fill="none" stroke="#141414" strokeWidth="7" strokeLinecap="round" />
                </svg>
                <div className="border-2 border-ink bg-cream px-3 py-2 text-center">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.12em]">Pair code</div>
                  <div className="font-display text-2xl font-semibold tracking-[0.2em]">K7M2XP</div>
                </div>
              </div>
            </div>
          </section>
        ) : null}

        {alerts}

        {view === "overview" ? (
          <FleetOverview
            robots={robots.map((robot) => ({
              id: robot.id,
              name: robot.name,
              mode: modeOf(robot),
              lastSeenAt: robot.lastSeenAt,
            }))}
            snapshots={snapshots}
            onOpen={(id) => showStage(id)}
          />
        ) : (
        <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_22rem] 2xl:grid-cols-[minmax(0,1fr)_26rem]">
          <div className="min-w-0 space-y-3">
            <section
              className={immersive ? "fixed inset-0 z-50 flex flex-col bg-ink" : "border-2 border-ink bg-cream"}
              aria-label="Stage"
            >
              <div className={immersive ? "flex min-h-0 flex-1 bg-ink" : "bg-ink"}>
                {/* Capped by the window height, so the controls below stay on screen on wide monitors,
                    but never below 20rem, or a phone in landscape would get a postage stamp. */}
                <div
                  className={immersive ? "relative h-full w-full" : "relative mx-auto aspect-video w-full"}
                  style={immersive ? undefined : { maxWidth: "max(20rem, calc((100dvh - 20rem) * 16 / 9))" }}
                >
              {selectedSnap?.stream ? (
                <div
                  ref={zoom.layer}
                  {...zoom.handlers}
                  className={`absolute inset-0 overflow-hidden ${zoomed ? "cursor-grab active:cursor-grabbing" : ""}`}
                  style={{ touchAction: immersive || zoomed ? "none" : "pan-y" }}
                >
                  <RobotVideo
                    stream={selectedSnap.stream}
                    muted={!hear}
                    className={`h-full w-full ${immersive ? "object-contain" : "object-cover"}`}
                    style={{ transform: zoomTransform(zoom.view), transformOrigin: "center" }}
                  />
                </div>
              ) : selected && selectedSnap?.link === "busy" ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-8 text-center text-cream">
                  <p>
                    {selectedSnap.error ?? `${selected.name} is being driven from another window.`} I&apos;ll
                    check again every 15 seconds.
                  </p>
                  <button
                    type="button"
                    onClick={() => fleet.takeOver(selected.id)}
                    className="min-h-11 border-2 border-cream bg-sun px-4 font-display font-semibold text-ink hover:bg-cream"
                  >
                    Take over here
                  </button>
                </div>
              ) : selected && selectedSnap?.standby ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-8 text-center text-cream">
                  <p>
                    {selected.name} is on standby. The camera and microphone are off, and the screen is dark.
                  </p>
                  <button
                    type="button"
                    onClick={() => sendPower(selected.id, "wake")}
                    disabled={powerNote?.id === selected.id && powerNote.type === "wake"}
                    className="min-h-11 border-2 border-cream bg-mint px-5 font-display font-semibold text-ink hover:bg-cream disabled:opacity-60"
                  >
                    {powerNote?.id === selected.id && powerNote.type === "wake" ? "Waking…" : `Wake ${selected.name}`}
                  </button>
                </div>
              ) : (
                <p className="absolute inset-0 flex items-center justify-center px-8 text-center text-cream">
                  {selected
                    ? selectedSnap?.link === "offline"
                      ? `${selected.name} is off or out of reach. A tap on the phone wakes it.`
                      : "No picture yet. If Kevin is awake, the cheap camera is on its way."
                    : robots.length === 0
                      ? "No robot on stage yet. Add one, and its picture shows up here."
                      : "Pick a robot above. The others stay in the cheap seats."}
                </p>
              )}

              {selected && selectedSnap ? (
                <>
                  <div className="absolute left-3 top-3 flex flex-wrap gap-2 text-xs sm:text-sm">
                    <span
                      className={`border-2 border-ink px-2 py-0.5 font-display font-semibold ${
                        live ? "bg-mint text-ink" : "bg-sun text-ink"
                      }`}
                    >
                      ● {statusLabel(selectedSnap)}
                    </span>
                    {live && !cameraMode && selectedSnap.auto ? <ModeBadge auto={selectedSnap.auto} /> : null}
                    {live && !cameraMode && telemetry?.view ? <ViewStrip view={telemetry.view} /> : null}
                    {rtt !== null ? (
                      <span className={`px-2 py-0.5 ${hudTone[rttTone(rtt)]}`}>{rtt} ms</span>
                    ) : null}
                    {telemetry?.net ? (
                      <span className="bg-ink/80 px-2 py-0.5 text-cream">
                        {telemetry.net.type} · {telemetry.net.level}/4
                      </span>
                    ) : null}
                    {telemetry?.media ? (
                      <span className="hidden bg-ink/80 px-2 py-0.5 text-cream sm:inline">
                        {telemetry.media.height}p
                      </span>
                    ) : null}
                  </div>
                  <div className="absolute right-3 top-3 flex flex-wrap justify-end gap-2 text-xs sm:text-sm">
                    {telemetry?.phone ? (
                      <span className={`px-2 py-0.5 ${hudTone[phoneBatteryTone(telemetry.phone.battery, telemetry.phone.charging)]}`}>
                        Phone {Math.round(telemetry.phone.battery)}%
                      </span>
                    ) : null}
                    {telemetry?.board && telemetry.board.motorMv > 0 ? (
                      <span className={`px-2 py-0.5 ${hudTone[motorTone(telemetry.board.motorMv)]}`}>
                        Motors {volts(telemetry.board.motorMv)}
                      </span>
                    ) : null}
                  </div>
                  {selectedSnap.pip ? (
                    <button
                      type="button"
                      onClick={() => setCamera(facing === "back" ? "front" : "back")}
                      disabled={!live}
                      aria-label={`Swap cameras: put the ${facing === "back" ? "front" : "back"} camera in the big picture`}
                      className="group absolute right-3 top-12 w-28 border-2 border-ink bg-ink sm:w-40 lg:w-48"
                    >
                      <RobotVideo stream={selectedSnap.pip} muted className="aspect-[4/3] w-full object-cover" />
                      <span className="absolute bottom-0 left-0 right-0 bg-ink/80 px-1.5 py-0.5 text-left text-xs text-cream group-hover:bg-sun group-hover:text-ink">
                        {facing === "back" ? "Front" : "Back"} cam · tap to swap
                      </span>
                    </button>
                  ) : null}
                  <div className="absolute bottom-3 left-3 bg-ink/80 px-3 py-2 text-cream">
                    <span className="font-display text-2xl font-semibold tabular-nums sm:text-3xl">
                      {telemetry?.gps ? kmh(telemetry.gps.speed) : "0.0"}
                    </span>{" "}
                    km/h
                    <span className="hidden text-xs sm:block">
                      {drivenKm.toFixed(2)} km this drive · {facing} camera
                    </span>
                  </div>
                </>
              ) : null}

              {selectedSnap?.stream ? (
                <div
                  className={`absolute left-3 top-1/2 -translate-y-1/2 ${immersive ? "flex" : "hidden sm:flex"}`}
                >
                  {zoomControls(true)}
                </div>
              ) : null}

              {immersive ? (
                <button
                  type="button"
                  onClick={stopAll}
                  className="absolute bottom-3 left-1/2 min-h-12 -translate-x-1/2 border-2 border-ink bg-[#9f1d1d] px-5 font-display text-sm font-semibold tracking-wide text-cream"
                >
                  {stopNote ?? "STOP ALL"}
                </button>
              ) : null}

              {talking ? (
                <p className="absolute bottom-3 right-3 border-2 border-ink bg-rust px-3 py-1 text-sm font-semibold text-ink lg:right-3" role="status">
                  ● You&apos;re on {selected?.name ?? "Kevin"}&apos;s speaker
                </p>
              ) : cameraMode ? null : (
                <div className="touch-only absolute bottom-3 right-3">
                  <Joystick onChange={setStick} disabled={!live} />
                </div>
              )}
                </div>
              </div>

            {selectedSnap?.stream && !immersive ? (
              <div className="flex items-center justify-between gap-2 border-t-2 border-ink bg-ink px-3 py-2 sm:hidden">
                <span className="text-xs text-cream/80">Pinch or use the buttons to zoom</span>
                {zoomControls(false)}
              </div>
            ) : null}

            {notice ? (
              <p className="border-t-2 border-ink bg-sun px-4 py-2" role="status">
                {notice}
              </p>
            ) : null}

            {selected && live && !cameraMode && !immersive ? (
              <AutoPanel
                key={selected.id}
                name={selected.name}
                auto={selectedSnap?.auto ?? null}
                ask={selectedSnap?.autoAsk ?? null}
                limitPct={limitPct}
                onRequest={(request) => fleet.auto(request)}
                onStop={() => fleet.stopSelected()}
              />
            ) : null}

            <div
              className={`flex-wrap items-center gap-x-6 gap-y-3 border-t-2 border-ink px-4 py-3 ${immersive ? "hidden" : "flex"}`}
            >
              {cameraMode ? (
                <p className="min-w-48 flex-1 text-sm">
                  <strong>Camera mode.</strong> Driving is off; {selected?.name ?? "the robot"} stays awake and watches.
                </p>
              ) : (
              <>
              <div className="hidden min-w-40 sm:block" aria-label={`Wheels: left ${wheels.l}, right ${wheels.r}`}>
                <p className="text-xs font-semibold uppercase tracking-[0.1em]">Wheels</p>
                {(["l", "r"] as const).map((side) => {
                  const value = wheels[side];
                  const width = Math.min(50, Math.abs(value) / 2);
                  return (
                    <div key={side} className="mt-1 flex items-center gap-2 text-xs" aria-hidden="true">
                      <span className="w-3 font-semibold uppercase">{side}</span>
                      <span className="relative h-2.5 flex-1 border-2 border-ink bg-white/60">
                        <span className="absolute inset-y-0 left-1/2 w-px bg-ink/40" />
                        <span
                          className="absolute inset-y-0 bg-field"
                          style={value >= 0 ? { left: "50%", width: `${width}%` } : { right: "50%", width: `${width}%` }}
                        />
                      </span>
                      <span className="w-8 text-right font-semibold tabular-nums">{value}</span>
                    </div>
                  );
                })}
              </div>

              <div className="min-w-48 flex-1">
                <label className="text-xs font-semibold uppercase tracking-[0.1em]" htmlFor="speed-limit">
                  Speed limit {limitPct}%
                </label>
                <input
                  id="speed-limit"
                  type="range"
                  min={10}
                  max={100}
                  step={5}
                  value={limitPct}
                  onChange={(event) => changeLimit(Number(event.target.value))}
                  className="mt-1 w-full accent-field"
                />
              </div>
              </>
              )}

              <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">
                <div role="group" aria-label="Camera" className="col-span-2 flex border-2 border-ink">
                  {(["back", "front"] as const).map((side) => (
                    <button
                      key={side}
                      type="button"
                      aria-pressed={facing === side}
                      disabled={!live}
                      onClick={() => setCamera(side)}
                      className={`min-h-11 flex-1 px-3 text-sm font-semibold first:border-r-2 first:border-ink disabled:cursor-not-allowed disabled:opacity-40 ${
                        facing === side ? "bg-ink text-cream" : "bg-white/60 hover:bg-sun/40"
                      }`}
                    >
                      {side === "back" ? "Back cam" : "Front cam"}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  aria-pressed={hear}
                  disabled={!live}
                  onClick={() => {
                    const next = !hear;
                    setHear(next);
                    fleet.setHear(next);
                  }}
                  className={`min-h-11 border-2 border-ink px-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${
                    hear ? "bg-mint" : "bg-white/60 hover:bg-sun/40"
                  }`}
                >
                  {hear ? "Sound on" : "Sound off"}
                </button>
                <button
                  type="button"
                  aria-pressed={lightOn}
                  disabled={!live || !hasLight}
                  title={live && !hasLight ? "This phone has no flash." : "The phone's flash, as a lamp (L)"}
                  onClick={toggleLight}
                  className={`min-h-11 border-2 border-ink px-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${
                    lightOn ? "bg-sun" : "bg-white/60 hover:bg-sun/40"
                  }`}
                >
                  {live && !hasLight ? "No light" : lightOn ? "Light on" : "Light off"}
                </button>
                <button
                  type="button"
                  aria-pressed={talking}
                  disabled={!live}
                  className={`col-span-2 min-h-14 touch-none select-none border-2 border-ink px-5 font-display text-base font-semibold disabled:cursor-not-allowed sm:min-h-12 disabled:opacity-40 ${
                    talking ? "bg-rust" : "bg-sun hover:bg-[#e8b43c]"
                  }`}
                  onContextMenu={(event) => event.preventDefault()}
                  onPointerDown={() => void holdTalk(true)}
                  onPointerUp={() => void holdTalk(false)}
                  onPointerCancel={() => void holdTalk(false)}
                  onPointerLeave={() => {
                    if (talking) void holdTalk(false);
                  }}
                  onKeyDown={(event) => {
                    if (event.repeat) return;
                    if (event.key === " " || event.key === "Enter") void holdTalk(true);
                  }}
                  onKeyUp={(event) => {
                    if (event.key === " " || event.key === "Enter") void holdTalk(false);
                  }}
                >
                  {talking ? "Talking… let go" : "Hold to talk"}
                </button>
              </div>
            </div>

              <div
                className={`flex-wrap items-center gap-2 border-t-2 border-ink px-4 py-2.5 ${immersive ? "hidden" : "flex"}`}
              >
                {selected ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="mr-1 text-xs font-semibold uppercase tracking-[0.1em]">Mode</span>
                    <div role="group" aria-label="Mode" className="flex border-2 border-ink">
                      {ROBOT_MODES.map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          aria-pressed={modeOf(selected) === mode}
                          onClick={() => void switchMode(selected, mode)}
                          title={
                            mode === "robot"
                              ? "Drive, motor board, and trips."
                              : "A security camera: no driving, stays awake with nobody watching."
                          }
                          className={`min-h-10 px-3 text-sm font-semibold first:border-r-2 first:border-ink ${
                            modeOf(selected) === mode ? "bg-ink text-cream" : "bg-white/60 hover:bg-sun/40"
                          }`}
                        >
                          {mode === "robot" ? "Robot" : "Camera"}
                        </button>
                      ))}
                    </div>
                    {modeNote?.id === selected.id ? (
                      <span className="text-sm" role="alert">
                        {modeNote.text}
                      </span>
                    ) : null}
                  </div>
                ) : null}
                {selected && selectedSnap && (selectedSnap.online || selectedSnap.standby) ? (
                  <div className="flex flex-wrap items-center gap-2" aria-label="Power">
                    <span className="mr-1 text-xs font-semibold uppercase tracking-[0.1em]">Mission</span>
                    {selectedSnap.standby ? (
                      <button
                        type="button"
                        onClick={() => sendPower(selected.id, "wake")}
                        className="min-h-10 border-2 border-ink bg-mint px-3 text-sm font-semibold hover:bg-ink hover:text-cream"
                      >
                        Wake
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => sendPower(selected.id, "standby")}
                        disabled={powerNote?.id === selected.id && powerNote.type === "standby"}
                        title={
                          cameraMode
                            ? "Turns the camera off and keeps it reachable."
                            : "Turns the camera off and keeps the robot reachable. It also does this by itself after 10 minutes with nobody watching."
                        }
                        className="min-h-10 border-2 border-ink bg-white/60 px-3 text-sm font-semibold hover:bg-sun/40 disabled:opacity-60"
                      >
                        {powerNote?.id === selected.id && powerNote.type === "standby" ? "Ending…" : "End mission"}
                      </button>
                    )}
                {confirmOff ? (
                  <span className="flex flex-wrap items-center gap-2 border-2 border-ink bg-rust px-3 py-1.5 text-sm" role="alert">
                    Turn {selected.name} off? You can&apos;t wake it from here again; someone has to tap the phone.
                    <button
                      type="button"
                      onClick={() => sendPower(selected.id, "off")}
                      className="min-h-9 border-2 border-ink bg-ink px-3 font-semibold text-cream"
                    >
                      Turn off
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmOff(false)}
                      className="min-h-9 border-2 border-ink bg-cream px-3 font-semibold"
                    >
                      Keep it on
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmOff(true)}
                    className="min-h-11 border-2 border-ink bg-white/60 px-4 text-sm font-semibold hover:bg-rust"
                  >
                    {powerNote?.id === selected.id && powerNote.type === "off" ? "Turning off…" : "Turn off…"}
                  </button>
                )}
                  </div>
                ) : null}
                <div className="ml-auto hidden flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink/85 xl:flex">
              {cameraMode ? null : (
                <>
              <span>
                <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> drive
              </span>
              <span>
                <kbd>Shift</kbd> boost
              </span>
              <span>
                <kbd>Space</kbd> stop this one, Auto too
              </span>
                </>
              )}
              <span>
                <kbd>Esc</kbd> stop all
              </span>
              <span>
                <kbd>T</kbd> hold to talk
              </span>
              <span>
                <kbd>L</kbd> light
              </span>
              <span>
                <kbd>+</kbd> <kbd>−</kbd> <kbd>0</kbd> zoom
              </span>
              {cameraMode ? null : <span className="text-ink/75">Gamepad: stick drives, A stops</span>}
                </div>
                {selected ? (
                  <button
                    type="button"
                    onClick={() => setShowTools((open) => !open)}
                    aria-expanded={showTools}
                    aria-controls="robot-tools"
                    className="ml-auto min-h-10 border-2 border-ink bg-white/60 px-3 text-sm font-semibold hover:bg-sun/40 xl:ml-0"
                  >
                    {showTools ? "Close settings" : "Settings"}
                  </button>
                ) : null}
              </div>

              {selected && showTools && !immersive ? (
                <div id="robot-tools" className="border-t-2 border-ink px-4 pb-4">
                  {live && telemetry?.view ? (
                    <RobotEyes key={`eyes-${selected.id}`} name={selected.name} view={telemetry.view} onSet={(change) => fleet.setEyes(change)} />
                  ) : null}
                  <RobotLogs
                    key={selected.id}
                    name={selected.name}
                    live={live}
                    onDownload={(hours, onProgress) => fleet.downloadLogs(selected.id, hours, onProgress)}
                  />
                  <RobotTools id={selected.id} name={selected.name} />
                </div>
              ) : null}
            </section>

            {/* Only while live: after a hang-up or standby it kept the last call's 720p,
                ping and "Connected" board as if Kevin were still on the line. The map keeps
                the last position. */}
            {selected ? (
              <TelemetryPanel
                telemetry={selectedSnap?.link === "live" ? telemetry : null}
                pingMs={selectedSnap?.link === "live" ? (selectedSnap.pingMs ?? null) : null}
              />
            ) : null}
          </div>

          <aside className="grid content-start gap-3">
            <section className="border-2 border-ink bg-cream" aria-labelledby="map-title">
              <div className="flex items-center justify-between border-b-2 border-ink px-3 py-2">
                <h2 id="map-title" className="font-display text-lg font-semibold">
                  Map
                </h2>
                <span className="text-xs">
                  {telemetry?.gps
                    ? telemetry.gps.fix
                      ? `GPS fix · ±${Math.round(telemetry.gps.acc)} m`
                      : "Waiting for a GPS fix"
                    : "No position yet"}
                </span>
              </div>
              <FleetMap
                markers={markers}
                trail={trail}
                className={planning && auto ? "h-80 lg:h-96" : undefined}
                plan={{
                  points: auto ? route : NO_POINTS,
                  next: auto?.points ? (auto.point ?? 0) : 0,
                  from: telemetry?.gps?.fix ? [telemetry.gps.lat, telemetry.gps.lon] : null,
                  onAdd:
                    editing && selectedId
                      ? (lat, lon) =>
                          setRoutes((current) => {
                            const points = current[selectedId] ?? NO_POINTS;
                            if (points.length >= ROUTE_MAX_POINTS) return current;
                            return { ...current, [selectedId]: [...points, { lat, lon }] };
                          })
                      : null,
                }}
              />
              {selected && auto ? (
                <RoutePlanner
                  key={selected.id}
                  name={selected.name}
                  auto={auto}
                  ask={selectedSnap?.autoAsk ?? null}
                  gps={telemetry?.gps ?? null}
                  limitPct={limitPct}
                  planning={planning}
                  points={route}
                  onPlanning={setPlanning}
                  onPoints={(points) => setRoutes((current) => ({ ...current, [selected.id]: points }))}
                  onRequest={(request) => fleet.auto(request)}
                  onStop={() => fleet.stopSelected()}
                />
              ) : null}
              <p className="border-t-2 border-ink px-3 py-1.5 text-sm">
                <strong>{drivenKm.toFixed(2)} km</strong> driven this session
              </p>
            </section>
            {selected && !cameraMode ? (
              <BoardPicker
                robots={boardRobots}
                selectedId={selected.id}
                onPlan={runBoardPlan}
                onSearch={(robotId) => fleet.searchBoards(robotId)}
                onRelease={(robotId) => fleet.releaseBoard(robotId)}
              />
            ) : selected ? (
              <CameraEvents key={selected.id} robotId={selected.id} name={selected.name} />
            ) : (
              <p className="border-2 border-dashed border-ink p-4 text-sm">
                Pick a robot to see its battery, link, motion, and motor board.
              </p>
            )}
          </aside>
        </div>
        )}
      </main>
    </div>
  );
}
