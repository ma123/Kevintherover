/** One motion event from a phone in camera mode. */
export type CameraEvent = {
  id: number;
  at: string;
  /** Share of the picture that moved, 0..1. */
  score: number;
};

export const EVENT_COLUMNS = "id, at, score" as const;

/** How many of [events] happened in the [windowMs] before [nowMs]. */
export function countSince(events: CameraEvent[], nowMs: number, windowMs = 24 * 3_600_000): number {
  return events.filter((event) => {
    const at = Date.parse(event.at);
    return Number.isFinite(at) && at <= nowMs && nowMs - at < windowMs;
  }).length;
}

/** "12% of the picture", never below 1% for an event that fired. */
export function scoreLabel(score: number): string {
  const pct = Math.max(1, Math.round(Math.min(Math.max(score, 0), 1) * 100));
  return `${pct}% of the picture`;
}
