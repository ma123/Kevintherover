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
};

/** Null for no reason; a newer phone may send one this page does not know. */
export function autoReason(reason: string | undefined): string | null {
  if (!reason) return null;
  return Object.hasOwn(REASONS, reason) ? (REASONS[reason] ?? null) : "Kevin stopped by himself.";
}
