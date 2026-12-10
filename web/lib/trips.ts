/**
 * Trips: one per mission, uploaded by the phone. See supabase/migrations/*_trips.sql.
 * Pure helpers here; pages fetch with Supabase and pass rows in.
 */

/** The flagship mission: one village to the next, across the fields. */
export const MISSION_M = 3900;

export type TripRow = {
  id: string;
  started_at: string;
  ended_at: string;
  distance_m: number;
  duration_s: number;
  moving_s: number;
  max_speed_mps: number;
  avg_speed_mps: number;
  min_motor_mv: number | null;
  link_drops: number;
  is_public: boolean;
  note: string | null;
};

/** Columns anon may read: everything but robot_id. Selects must name them. */
export const TRIP_COLUMNS =
  "id, started_at, ended_at, distance_m, duration_s, moving_s, max_speed_mps, avg_speed_mps, min_motor_mv, link_drops, is_public, note";

export type TripPoint = {
  ts: string;
  lat: number | null;
  lon: number | null;
  accuracy_m: number | null;
  speed_mps: number | null;
  cmd_l: number;
  cmd_r: number;
  motor_mv: number | null;
  phone_battery_pct: number | null;
  phone_temp_c: number | null;
  rtt_ms: number | null;
  loss_pct: number | null;
  link_live: boolean;
};

export const POINT_COLUMNS =
  "ts, lat, lon, accuracy_m, speed_mps, cmd_l, cmd_r, motor_mv, phone_battery_pct, phone_temp_c, rtt_ms, loss_pct, link_live";

/** What public_trip_route() returns: trimmed, no battery or link quality. */
export type PublicPoint = {
  ts: string;
  lat: number;
  lon: number;
  speed_mps: number | null;
  link_live: boolean;
};

export const NOTE_MAX = 500;

export function km(meters: number, digits = 2): string {
  return `${(Math.max(0, meters) / 1000).toFixed(digits)} km`;
}

export function kmhFromMps(mps: number): string {
  return `${(Math.max(0, mps) * 3.6).toFixed(1)} km/h`;
}

/** "1 h 05 min", "12 min 03 s", "45 s". */
export function duration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rest = s % 60;
  if (h > 0) return `${h} h ${String(m).padStart(2, "0")} min`;
  if (m > 0) return `${m} min ${String(rest).padStart(2, "0")} s`;
  return `${rest} s`;
}

export function volts(mv: number | null): string {
  return mv === null ? "–" : `${(mv / 1000).toFixed(2)} V`;
}

/** Share of the 3.9 km mission, 0 to 100. */
export function missionPercent(meters: number): number {
  if (!Number.isFinite(meters) || meters <= 0) return 0;
  return Math.min(100, (meters / MISSION_M) * 100);
}

/** Under this, a trip is a stand-still: Kevin was awake but never really drove. */
export const IDLE_TRIP_M = 5;

export function isIdleTrip(trip: Pick<TripRow, "distance_m">): boolean {
  return !(trip.distance_m >= IDLE_TRIP_M);
}

/** Sums for the trips table footer. */
export function tripTotals(trips: Pick<TripRow, "distance_m" | "duration_s" | "moving_s">[]): {
  count: number;
  distanceM: number;
  durationS: number;
  movingS: number;
} {
  return trips.reduce(
    (sum, trip) => ({
      count: sum.count + 1,
      distanceM: sum.distanceM + Math.max(0, trip.distance_m),
      durationS: sum.durationS + Math.max(0, trip.duration_s),
      movingS: sum.movingS + Math.max(0, trip.moving_s),
    }),
    { count: 0, distanceM: 0, durationS: 0, movingS: 0 },
  );
}

export function bestDistance(trips: Pick<TripRow, "distance_m">[]): number {
  return trips.reduce((best, trip) => Math.max(best, trip.distance_m), 0);
}

/** The route as [lat, lon] pairs, skipping seconds without a position. */
/** Same rules as the phone's TripMath, so the chart agrees with the distance. */
const TRACK_MAX_ACCURACY_M = 25;
const TRACK_MIN_STEP_M = 3;
const TRACK_MAX_JUMP_MPS = 10;

function trackMeters(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const toRad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * toRad;
  const dLon = (b.lon - a.lon) * toRad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * toRad) * Math.cos(b.lat * toRad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h))));
}

/** Speeds are averaged over at least this long, like the phone's top speed. */
const TRACK_WINDOW_S = 5;

/**
 * Speed in km/h from the GPS track, one value per counted point and null elsewhere.
 * Many phones report no GPS speed (or 0) at walking pace, so the track is the honest
 * source. Each value is the distance over the last 5 s of counted steps, divided by
 * at least 5 s, so one quick hop between two fixes does not read as 27 km/h.
 */
export function trackSpeedsKmh(
  points: { ts: string; lat: number | null; lon: number | null; accuracy_m: number | null }[],
): (number | null)[] {
  const out: (number | null)[] = points.map(() => null);
  const steps: { meters: number; seconds: number }[] = [];
  let anchor: { lat: number; lon: number; t: number } | null = null;
  points.forEach((point, index) => {
    if (point.lat === null || point.lon === null) return;
    if (point.accuracy_m !== null && point.accuracy_m > TRACK_MAX_ACCURACY_M) return;
    const here = { lat: point.lat, lon: point.lon, t: Date.parse(point.ts) };
    if (!anchor) {
      anchor = here;
      out[index] = 0;
      return;
    }
    const seconds = (here.t - anchor.t) / 1000;
    if (seconds <= 0) return;
    const meters = trackMeters(anchor, here);
    if (meters / seconds > TRACK_MAX_JUMP_MPS || meters < TRACK_MIN_STEP_M) return;
    steps.push({ meters, seconds });
    let windowMeters = 0;
    let windowSeconds = 0;
    for (let i = steps.length - 1; i >= 0 && windowSeconds < TRACK_WINDOW_S; i--) {
      windowMeters += steps[i]!.meters;
      windowSeconds += steps[i]!.seconds;
    }
    out[index] = (windowMeters / Math.max(windowSeconds, TRACK_WINDOW_S)) * 3.6;
    anchor = here;
  });
  return out;
}

export function routeOf(points: { lat: number | null; lon: number | null }[]): [number, number][] {
  return points.flatMap((point) =>
    point.lat === null || point.lon === null ? [] : [[point.lat, point.lon] as [number, number]],
  );
}

/**
 * Where the operator's call went from live to lost. The position is the last known
 * one at that second, so a drop in a GPS gap still lands on the map.
 */
export function linkDropsOf(
  points: { ts: string; lat: number | null; lon: number | null; link_live: boolean }[],
): { ts: string; lat: number; lon: number }[] {
  const drops: { ts: string; lat: number; lon: number }[] = [];
  let lastPosition: [number, number] | null = null;
  let previous: boolean | null = null;
  for (const point of points) {
    if (point.lat !== null && point.lon !== null) lastPosition = [point.lat, point.lon];
    if (previous === true && !point.link_live && lastPosition) {
      drops.push({ ts: point.ts, lat: lastPosition[0], lon: lastPosition[1] });
    }
    previous = point.link_live;
  }
  return drops;
}

export type SeriesPoint = { t: number; v: number };

/**
 * A chart series in seconds since the start. Long trips are thinned to about `max`
 * points by keeping each bucket's minimum and maximum, so dips and peaks survive.
 */
export function seriesOf(
  points: { ts: string }[],
  value: (index: number) => number | null,
  max = 600,
): SeriesPoint[] {
  if (points.length === 0) return [];
  const start = Date.parse(points[0]!.ts);
  const all: SeriesPoint[] = [];
  points.forEach((point, index) => {
    const v = value(index);
    if (v === null || !Number.isFinite(v)) return;
    all.push({ t: (Date.parse(point.ts) - start) / 1000, v });
  });
  if (all.length <= max) return all;
  const bucket = Math.ceil(all.length / Math.floor(max / 2));
  const thin: SeriesPoint[] = [];
  for (let i = 0; i < all.length; i += bucket) {
    const slice = all.slice(i, i + bucket);
    let low = slice[0]!;
    let high = slice[0]!;
    for (const item of slice) {
      if (item.v < low.v) low = item;
      if (item.v > high.v) high = item;
    }
    if (low === high) thin.push(low);
    else thin.push(...(low.t < high.t ? [low, high] : [high, low]));
  }
  return thin;
}

/** A clean note for the trips table, or null to clear it. Throws on control characters. */
export function normalizeNote(raw: string): string | null {
  const note = raw.trim();
  if (!note) return null;
  if (note.length > NOTE_MAX) throw new Error(`Keep the note under ${NOTE_MAX} characters.`);
  if (/[\u0000-\u001F\u007F]/.test(note)) throw new Error("The note has a character I can't store.");
  return note;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function normalizeTripId(raw: string): string | null {
  const id = raw.trim().toLowerCase();
  return UUID.test(id) ? id : null;
}
