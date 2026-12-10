/** motion: something moved. covered: the picture went dark and flat. moved: the phone was turned. */
export type CameraEventKind = "motion" | "covered" | "moved";

/** One event from a phone in camera mode. */
export type CameraEvent = {
  id: number;
  at: string;
  /** Share of the picture that moved, 0..1. 1 for covered and moved. */
  score: number;
  /** The clip the phone recorded for it, once uploaded; null when none was recorded. */
  clip_id: string | null;
  kind: CameraEventKind;
};

export const EVENT_COLUMNS = "id, at, score, clip_id, kind" as const;

/** What the event list says about an event. Tamper events say what happened instead of a score. */
export function eventLabel(event: Pick<CameraEvent, "kind" | "score">): string {
  if (event.kind === "covered") return "Covered or very dark";
  if (event.kind === "moved") return "Camera moved";
  return scoreLabel(event.score);
}

/** Covered and moved: shown so they stand out from ordinary motion. */
export function isTamper(event: Pick<CameraEvent, "kind">): boolean {
  return event.kind === "covered" || event.kind === "moved";
}

/** Private storage bucket with the clips, at <robot id>/<clip id>.mp4. */
export const CLIP_BUCKET = "camera-clips";

/** A clip takes about 10 s to record, then the upload; after this it is not coming. */
const CLIP_WAIT_MS = 2 * 60_000;

export function clipPath(robotId: string, clipId: string): string {
  return `${robotId}/${clipId}.mp4`;
}

/**
 * Whether an event's clip can be played: "ready" when the file is in storage, "coming"
 * while it may still be recording or uploading, "none" when there is none to play (not
 * recorded, lost with the phone offline, or deleted after a week).
 */
export function clipState(
  event: CameraEvent,
  uploaded: ReadonlySet<string>,
  nowMs: number,
): "ready" | "coming" | "none" {
  if (!event.clip_id) return "none";
  if (uploaded.has(`${event.clip_id}.mp4`)) return "ready";
  const at = Date.parse(event.at);
  return Number.isFinite(at) && nowMs - at < CLIP_WAIT_MS ? "coming" : "none";
}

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
