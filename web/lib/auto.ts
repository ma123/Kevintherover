import type { AutoSample } from "./protocol.ts";

/** Words and limits for Auto. The phone has the last say on all of them (Pilot.kt). */

export const AUTO_SECONDS = [5, 10, 20] as const;
export const AUTO_MAX_SPEED = 60;
export const AUTO_MIN_SPEED = 10;

/** The speed limit slider also counts for Auto, up to the phone's own maximum. */
export function autoSpeed(limitPct: number): number {
  if (!Number.isFinite(limitPct)) return AUTO_MIN_SPEED;
  return Math.max(AUTO_MIN_SPEED, Math.min(AUTO_MAX_SPEED, Math.round(limitPct)));
}

const REASONS: Record<string, string> = {
  taken_over: "You took the controls.",
  stopped: "Stopped.",
  done: "Done. He drove the whole time.",
  asked: "Waiting for you.",
  link: "The connection dropped out, so he stopped.",
  board: "The motor board isn't connected.",
  tilt: "He is leaning too far.",
  bump: "He hit something.",
  sensor: "The phone can't tell which way it points.",
  off_course: "He couldn't keep his direction. He may be stuck.",
  battery: "The phone's battery is too low.",
  hot: "The phone is too hot.",
  driving: "Let go of the controls first.",
  arrived: "He is there.",
  gps: "GPS isn't good enough to drive by.",
  north: "He couldn't find out which way is north. Drive him 5 m straight ahead by hand, then try again.",
  corridor: "He got too far from the route.",
  stuck: "He doesn't get any further. He may be stuck.",
  blocked: "Something is in his way.",
  blind: "He can't see where he drives. Is the back camera on?",
  far: "The next point is too far from where he stands.",
};

/** What he is doing in Auto, as a sentence. */
export function autoProgress(auto: AutoSample): string {
  if (auto.phase === "blocked") return "He stands: something is in front of him. He goes on once it is gone.";
  if (auto.phase === "blind") return "He stands: he can't see where he drives.";
  if (!auto.points) return "Kevin drives straight ahead by himself.";
  const where = `point ${auto.point ?? 1} of ${auto.points}`;
  if (auto.phase === "north") return `Straight ahead to find north, then to ${where}.`;
  if (auto.phase === "gps") return `He stands and waits for better GPS. Next is ${where}.`;
  if (auto.phase === "turn") return `Turning to ${where}.`;
  return `Driving to ${where} · ${auto.metersLeft ?? 0} m left.`;
}

/** Null for no reason; a newer phone may send one this page does not know. */
export function autoReason(reason: string | undefined): string | null {
  if (!reason) return null;
  return Object.hasOwn(REASONS, reason) ? (REASONS[reason] ?? null) : "Kevin stopped by himself.";
}
