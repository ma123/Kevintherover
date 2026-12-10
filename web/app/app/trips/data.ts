import { isAuthApiError, type User } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { isAnonymousValue } from "@/lib/auth";
import { publicSupabaseEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { POINT_COLUMNS, TRIP_COLUMNS, type TripPoint, type TripRow } from "@/lib/trips";

/** Six hours of samples. A longer trip draws its first six hours. */
const MAX_POINTS = 21_600;
/** PostgREST hands out at most this many rows per request. */
const PAGE = 1000;

type Client = Awaited<ReturnType<typeof createClient>>;

/**
 * Same gate as /app: an operator session, or off to sign in. [load] runs at the same
 * time as the session check, so a page pays one round trip instead of two. Its queries
 * run under the caller's RLS, and nothing it returns is used unless the check passes.
 */
export async function requireOperator<T = undefined>(
  load?: (supabase: Client) => Promise<T>,
): Promise<{ supabase: Client; user: User; loaded: T }> {
  if (!publicSupabaseEnv()) redirect("/login?error=config");
  const supabase = await createClient();
  const [{ data, error }, loaded] = await Promise.all([
    supabase.auth.getUser(),
    load ? load(supabase) : Promise.resolve(undefined as T),
  ]);
  if (error || !data.user) {
    if (error) console.error("trips session failed", error);
    if (!error || isAuthApiError(error)) {
      if (error?.status === 429) redirect("/login?error=busy");
      redirect("/auth/expired");
    }
    redirect("/login?error=busy");
  }
  if (isAnonymousValue(data.user.is_anonymous)) redirect("/login?error=robot");
  return { supabase, user: data.user, loaded };
}

export type OwnedTrip = TripRow & { robot_id: string; robot_name: string };

/**
 * The operator's own trips, newest first. RLS already limits a signed-in operator to
 * their own trips; the robot list is fetched alongside for the names and as a second
 * filter, in case a policy ever widens again.
 */
export async function ownTrips(supabase: Client, limit = 200): Promise<{ trips: OwnedTrip[]; error: boolean }> {
  const [robotResult, tripResult] = await Promise.all([
    supabase.from("robots").select("id, name"),
    supabase
      .from("trips")
      .select(`${TRIP_COLUMNS}, robot_id`)
      .order("started_at", { ascending: false })
      .limit(limit),
  ]);
  if (robotResult.error) {
    console.error("list robots for trips failed", robotResult.error);
    return { trips: [], error: true };
  }
  if (tripResult.error) {
    console.error("list trips failed", tripResult.error);
    return { trips: [], error: true };
  }
  const names = new Map((robotResult.data ?? []).map((robot) => [robot.id, robot.name]));
  return {
    trips: (tripResult.data ?? [])
      .filter((trip) => names.has(trip.robot_id))
      .map((trip) => ({ ...trip, robot_name: names.get(trip.robot_id)! })),
    error: false,
  };
}

export async function tripPoints(
  supabase: Client,
  tripId: string,
): Promise<{ points: TripPoint[]; truncated: boolean; error: boolean }> {
  const page = (from: number) =>
    supabase
      .from("trip_points")
      .select(POINT_COLUMNS, from === 0 ? { count: "exact" } : undefined)
      .eq("trip_id", tripId)
      .order("ts", { ascending: true })
      .range(from, from + PAGE - 1);

  // The first page also counts the rows, so the rest can be fetched side by side.
  const first = await page(0);
  if (first.error) {
    console.error("trip points failed", first.error);
    return { points: [], truncated: false, error: true };
  }
  const points: TripPoint[] = [...(first.data ?? [])];
  const total = Math.min(first.count ?? points.length, MAX_POINTS);
  const rest: number[] = [];
  for (let from = PAGE; from < total; from += PAGE) rest.push(from);
  const pages = await Promise.all(rest.map(page));
  for (const result of pages) {
    if (result.error) {
      console.error("trip points failed", result.error);
      return { points, truncated: false, error: true };
    }
    points.push(...(result.data ?? []));
  }
  return { points, truncated: (first.count ?? 0) > MAX_POINTS, error: false };
}
