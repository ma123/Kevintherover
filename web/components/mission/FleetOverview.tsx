"use client";

import { useEffect, useMemo, useState } from "react";
import { RobotVideo } from "@/components/mission/RobotVideo";
import { formatWhen } from "@/lib/format";
import { groupFleet, motionByRobot, motionLine, type MotionSummary, type OverviewItem } from "@/lib/fleet-overview";
import type { RobotMode } from "@/lib/protocol";
import type { ConnectionSnapshot, LinkState } from "@/lib/rtc/snapshot";
import { createClient } from "@/lib/supabase/client";

/** Motion counts refresh this often; a tile is a glance, not a live feed of events. */
const MOTION_POLL_MS = 30_000;

export type OverviewRobot = { id: string; name: string; mode: RobotMode; lastSeenAt: string };

type Tile = OverviewItem & { lastSeenAt: string; snap: ConnectionSnapshot | undefined };

const linkLabel: Record<LinkState, string> = {
  offline: "Asleep",
  connecting: "Connecting",
  live: "Live",
  reconnecting: "Reconnecting",
  busy: "Busy elsewhere",
};

function dotClass(tile: Tile): string {
  if (tile.link === "live") return "bg-mint";
  if (tile.link === "connecting" || tile.link === "reconnecting") return "bg-sun";
  return "bg-ink/30";
}

function statusText(tile: Tile): string {
  if (tile.standby) return "Standby";
  if (tile.link === "offline") return `Last seen ${formatWhen(tile.lastSeenAt)}`;
  const phone = tile.snap?.telemetry?.phone;
  const battery = phone ? ` · ${Math.round(phone.battery)}%${phone.charging ? " charging" : ""}` : "";
  return `${linkLabel[tile.link]}${battery}`;
}

/**
 * Every camera and robot at once: a live picture from each (the small one every robot
 * already sends), its state, and for cameras the motion of the last 24 hours. A tile
 * opens that device on the stage.
 */
export function FleetOverview({
  robots,
  snapshots,
  onOpen,
}: {
  robots: OverviewRobot[];
  snapshots: ReadonlyMap<string, ConnectionSnapshot>;
  onOpen: (id: string) => void;
}) {
  const tiles: Tile[] = robots.map((robot) => {
    const snap = snapshots.get(robot.id);
    return {
      id: robot.id,
      name: robot.name,
      mode: robot.mode,
      lastSeenAt: robot.lastSeenAt,
      link: snap?.link ?? "offline",
      standby: snap?.standby ?? false,
      snap,
    };
  });
  const { cameras, robots: rovers } = groupFleet(tiles);
  const cameraIds = useMemo(() => cameras.map((tile) => tile.id).sort().join(","), [cameras]);
  const motion = useCameraMotion(cameraIds);

  if (tiles.length === 0) {
    return (
      <p className="border-2 border-dashed border-ink p-4 text-sm">
        No cameras or robots yet. Press <strong>Add robot</strong> and type the code from the phone.
      </p>
    );
  }

  return (
    <div className="space-y-5">
      <Group title="Cameras" empty="No cameras. Switch a robot to Camera mode on its stage." tiles={cameras} onOpen={onOpen} motion={motion} />
      <Group title="Robots" empty="No robots. Every phone is a camera right now." tiles={rovers} onOpen={onOpen} motion={motion} />
    </div>
  );
}

function Group({
  title,
  empty,
  tiles,
  onOpen,
  motion,
}: {
  title: string;
  empty: string;
  tiles: Tile[];
  onOpen: (id: string) => void;
  motion: ReadonlyMap<string, MotionSummary>;
}) {
  const id = `overview-${title.toLowerCase()}`;
  const live = tiles.filter((tile) => tile.link === "live").length;
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mb-2 flex items-baseline gap-2 font-display text-xl font-semibold">
        {title}
        <span className="text-sm font-normal text-ink/75">
          {tiles.length} · {live} live
        </span>
      </h2>
      {tiles.length === 0 ? (
        <p className="border-2 border-dashed border-ink px-4 py-3 text-sm">{empty}</p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {tiles.map((tile) => (
            <li key={tile.id}>
              <TileButton tile={tile} motion={motion.get(tile.id)} onOpen={onOpen} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function TileButton({
  tile,
  motion,
  onOpen,
}: {
  tile: Tile;
  motion: MotionSummary | undefined;
  onOpen: (id: string) => void;
}) {
  const camera = tile.mode === "camera";
  const status = statusText(tile);
  const motionText = camera ? motionLine(motion) : null;
  const lastMotion = camera && motion?.lastAt ? `last ${formatWhen(motion.lastAt)}` : null;
  return (
    <button
      type="button"
      onClick={() => onOpen(tile.id)}
      aria-label={`Open ${tile.name} on the stage. ${camera ? "Camera" : "Robot"}, ${status}${motionText ? `, ${motionText}` : ""}.`}
      className="group block w-full border-2 border-ink bg-cream text-left hover:shadow-[4px_4px_0_var(--color-sun)] focus-visible:shadow-[4px_4px_0_var(--color-sun)]"
    >
      <span className="relative block aspect-[4/3] overflow-hidden border-b-2 border-ink bg-ink">
        {tile.snap?.stream ? (
          <RobotVideo stream={tile.snap.stream} muted className="h-full w-full object-cover" />
        ) : (
          <span className="flex h-full items-center justify-center px-4 text-center text-sm text-cream/75">
            {tile.standby ? "On standby. Open it to wake." : tile.link === "offline" ? "Asleep or out of reach" : "Connecting…"}
          </span>
        )}
        <span
          className={`absolute left-2 top-2 border-2 border-ink px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.1em] ${
            camera ? "bg-mint" : "bg-sun"
          }`}
        >
          {camera ? "Camera" : "Robot"}
        </span>
        {tile.link === "live" ? (
          <span className="absolute right-2 top-2 border-2 border-ink bg-rust px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink">
            ● Live
          </span>
        ) : null}
      </span>
      <span className="block px-3 py-2">
        <span className="flex items-center gap-2 font-display text-base font-semibold">
          <span className={`h-2.5 w-2.5 shrink-0 rounded-full border border-ink ${dotClass(tile)}`} />
          <span className="truncate">{tile.name}</span>
        </span>
        {/* Times come from the clock, so server and browser can differ by a minute. */}
        <span className="block truncate text-xs" suppressHydrationWarning>
          {status}
        </span>
        {motionText ? (
          <span className="mt-0.5 block truncate text-xs text-ink/75" suppressHydrationWarning>
            {motionText}
            {lastMotion ? ` · ${lastMotion}` : ""}
          </span>
        ) : null}
      </span>
    </button>
  );
}

/** Motion of the last 24 hours for the given cameras (comma-joined ids), polled. */
function useCameraMotion(cameraIds: string): ReadonlyMap<string, MotionSummary> {
  const [motion, setMotion] = useState<ReadonlyMap<string, MotionSummary>>(() => new Map());

  useEffect(() => {
    const ids = cameraIds ? cameraIds.split(",") : [];
    if (ids.length === 0) return;
    const supabase = createClient();
    let cancelled = false;
    async function load() {
      const now = Date.now();
      const { data, error } = await supabase
        .from("camera_events")
        .select("robot_id, at")
        .in("robot_id", ids)
        .eq("kind", "motion")
        .gte("at", new Date(now - 24 * 3_600_000).toISOString())
        .order("at", { ascending: false })
        .limit(1000);
      if (cancelled) return;
      if (error) {
        console.error("overview motion failed", error);
        return;
      }
      setMotion(motionByRobot(data ?? [], Date.now()));
    }
    void load();
    const timer = window.setInterval(() => void load(), MOTION_POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [cameraIds]);

  return motion;
}
