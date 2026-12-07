import { isAuthApiError } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { isAnonymousValue } from "@/lib/auth";
import { publicSupabaseEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { POINT_COLUMNS, TRIP_COLUMNS, type TripPoint, type TripRow } from "@/lib/trips";

/** Six hours of samples. A longer trip draws its first six hours. */
const MAX_POINTS = 21_600;
/** PostgREST hands out at most this many rows per request. */
const PAGE = 1000;

/** Same gate as /app: an operator session, or off to sign in. */
export async function requireOperator() {
  if (!publicSupabaseEnv()) redirect("/login?error=config");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    if (error) console.error("trips session failed", error);
    if (!error || isAuthApiError(error)) {
      if (error?.status === 429) redirect("/login?error=busy");
      redirect("/auth/expired");
    }
    redirect("/login?error=busy");
  }
  if (isAnonymousValue(data.user.is_anonymous)) redirect("/login?error=robot");
  return { supabase, user: data.user };
}

export type OwnedTrip = TripRow & { robot_id: string; robot_name: string };

/**
 * The operator's own trips, newest first. Public trips of other people are readable
 * too, so the list is filtered to the operator's robots.
 */
export async function ownTrips(
  supabase: Awaited<ReturnType<typeof createClient>>,
  limit = 200,
): Promise<{ trips: OwnedTrip[]; error: boolean }> {
  const { data: robots, error: robotError } = await supabase.from("robots").select("id, name");
  if (robotError) {
    console.error("list robots for trips failed", robotError);
    return { trips: [], error: true };
  }
  const names = new Map((robots ?? []).map((robot) => [robot.id, robot.name]));
  if (names.size === 0) return { trips: [], error: false };
  const { data, error } = await supabase
    .from("trips")
    .select(`${TRIP_COLUMNS}, robot_id`)
    .in("robot_id", [...names.keys()])
    .order("started_at", { ascending: false })
    .limit(limit);
  if (error) {
    console.error("list trips failed", error);
    return { trips: [], error: true };
  }
  return {
    trips: (data ?? []).map((trip) => ({ ...trip, robot_name: names.get(trip.robot_id) ?? "Robot" })),
    error: false,
  };
}

export async function tripPoints(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tripId: string,
): Promise<{ points: TripPoint[]; truncated: boolean; error: boolean }> {
  const points: TripPoint[] = [];
  for (let from = 0; from < MAX_POINTS; from += PAGE) {
    const { data, error } = await supabase
      .from("trip_points")
      .select(POINT_COLUMNS)
      .eq("trip_id", tripId)
      .order("ts", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) {
      console.error("trip points failed", error);
      return { points, truncated: false, error: true };
    }
    points.push(...(data ?? []));
    if (!data || data.length < PAGE) return { points, truncated: false, error: false };
  }
  return { points, truncated: true, error: false };
}
