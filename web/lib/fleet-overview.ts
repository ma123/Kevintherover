import type { RobotMode } from "./protocol.ts";

/** Link states as the fleet sees them; mirrors LinkState in rtc/snapshot. */
export type OverviewLink = "offline" | "connecting" | "live" | "reconnecting" | "busy";

export type OverviewItem = {
  id: string;
  name: string;
  mode: RobotMode;
  link: OverviewLink;
  standby: boolean;
};

export type MotionSummary = { count: number; lastAt: string | null };

/** Live first, then the ones on their way, standby, and asleep; by name within each. */
function rank(item: OverviewItem): number {
  if (item.link === "live") return 0;
  if (item.link === "connecting" || item.link === "reconnecting" || item.link === "busy") return 1;
  if (item.standby) return 2;
  return 3;
}

function byRankThenName(a: OverviewItem, b: OverviewItem): number {
  return rank(a) - rank(b) || a.name.localeCompare(b.name, undefined, { sensitivity: "base" }) || a.id.localeCompare(b.id);
}

/** Cameras and robots in their own groups, each in a stable, useful order. */
export function groupFleet<T extends OverviewItem>(items: readonly T[]): { cameras: T[]; robots: T[] } {
  const cameras = items.filter((item) => item.mode === "camera").sort(byRankThenName);
  const robots = items.filter((item) => item.mode !== "camera").sort(byRankThenName);
  return { cameras, robots };
}

/** Motion per camera in the [windowMs] before [nowMs], from rows of any order. */
export function motionByRobot(
  events: readonly { robot_id: string; at: string }[],
  nowMs: number,
  windowMs = 24 * 3_600_000,
): Map<string, MotionSummary> {
  const out = new Map<string, MotionSummary>();
  for (const event of events) {
    const at = Date.parse(event.at);
    if (!Number.isFinite(at) || at > nowMs || nowMs - at >= windowMs) continue;
    const current = out.get(event.robot_id) ?? { count: 0, lastAt: null };
    current.count += 1;
    if (current.lastAt === null || at > Date.parse(current.lastAt)) current.lastAt = event.at;
    out.set(event.robot_id, current);
  }
  return out;
}

/** "3 motions today"-style line for a camera tile. */
export function motionLine(summary: MotionSummary | undefined): string {
  const count = summary?.count ?? 0;
  if (count === 0) return "No motion in 24 h";
  return count === 1 ? "1 motion in 24 h" : `${count} motions in 24 h`;
}
