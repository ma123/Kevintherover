import { MissionProgress } from "@/components/trips/MissionProgress";
import { RouteMap } from "@/components/trips/RouteMap";
import { createPublicClient } from "@/lib/supabase/public";
import { duration, km, kmhFromMps, TRIP_COLUMNS, type TripRow } from "@/lib/trips";

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "Europe/Bratislava" });

/**
 * Trips an owner made public, on the landing page. The route comes from
 * public_trip_route(), which leaves out the first and last 150 m, so the start
 * point stays private. No battery, phone, or link numbers are shown.
 */
export async function PublicTrips({ limit = 3 }: { limit?: number }) {
  const supabase = createPublicClient();
  if (!supabase) return null;

  const { data: trips, error } = await supabase
    .from("trips")
    .select(TRIP_COLUMNS)
    .eq("is_public", true)
    .order("started_at", { ascending: false })
    .limit(limit);
  if (error) {
    console.error("public trips failed", error);
    return null;
  }
  if (!trips?.length) return null;

  const routes = await Promise.all(
    trips.map(async (trip: TripRow) => {
      const { data, error: routeError } = await supabase.rpc("public_trip_route", { p_trip_id: trip.id });
      if (routeError) console.error("public route failed", routeError);
      return (data ?? []).map((point) => [point.lat, point.lon] as [number, number]);
    }),
  );

  return (
    <div className="mt-10">
      <h3 className="font-display text-2xl font-semibold tracking-tight">On the road</h3>
      <p className="mt-2 max-w-2xl">
        Real drives, logged by the phone one second at a time. The first and last 150 m of each route are left off
        the map.
      </p>
      <ul className="mt-5 grid gap-5 md:grid-cols-2">
        {trips.map((trip: TripRow, index) => (
          <li key={trip.id} className="border-2 border-ink bg-cream">
            <RouteMap route={routes[index] ?? []} className="h-56" />
            <div className="space-y-3 border-t-2 border-ink p-4">
              <p className="font-display text-lg font-semibold">{dateFormat.format(new Date(trip.started_at))}</p>
              {trip.note ? <p>{trip.note}</p> : null}
              <dl className="grid grid-cols-3 gap-2 text-sm">
                <div>
                  <dt className="text-xs text-ink/80">Distance</dt>
                  <dd className="font-display font-semibold tabular-nums">{km(trip.distance_m)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink/80">Moving</dt>
                  <dd className="font-display font-semibold tabular-nums">{duration(trip.moving_s)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink/80">Avg speed</dt>
                  <dd className="font-display font-semibold tabular-nums">{kmhFromMps(trip.avg_speed_mps)}</dd>
                </div>
              </dl>
              <MissionProgress meters={trip.distance_m} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
