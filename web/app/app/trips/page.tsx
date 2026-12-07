import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { MissionProgress } from "@/components/trips/MissionProgress";
import { TripControls } from "@/components/trips/TripControls";
import { bestDistance, duration, km, kmhFromMps, volts } from "@/lib/trips";
import { ownTrips, requireOperator } from "./data";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Trips",
  robots: { index: false, follow: false },
};

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Bratislava",
});

export default async function TripsPage() {
  const { supabase } = await requireOperator();
  const { trips, error } = await ownTrips(supabase);
  const best = bestDistance(trips);

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader
        wide
        action={
          <Link href="/app" className="min-h-11 border-2 border-cream px-3 py-2 text-sm font-semibold hover:bg-cream hover:text-ink">
            Mission control
          </Link>
        }
      />
      <main id="main" className="mx-auto w-full max-w-[1400px] flex-1 space-y-4 px-3 py-4 sm:px-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-semibold tracking-tight">Trips</h1>
            <p className="mt-1 text-sm text-ink/80">
              Every mission is a trip. The phone keeps it on its own storage and uploads it when it has internet.
            </p>
          </div>
          <div className="w-full max-w-sm border-2 border-ink bg-cream p-3">
            <MissionProgress meters={best} label="Best so far" />
          </div>
        </div>

        {error ? (
          <p className="border-2 border-ink bg-rust px-3 py-2" role="alert">
            I couldn&apos;t load your trips. Refresh the page.
          </p>
        ) : null}

        {trips.length === 0 && !error ? (
          <p className="border-2 border-dashed border-ink px-4 py-3 text-sm">
            No trips yet. Drive Kevin from mission control; when the mission ends, the trip shows up here.
          </p>
        ) : null}

        {trips.length > 0 ? (
          <div className="overflow-x-auto border-2 border-ink bg-cream">
            <table className="w-full min-w-[56rem] text-left text-sm">
              <thead className="border-b-2 border-ink text-xs uppercase tracking-[0.08em]">
                <tr>
                  <th scope="col" className="px-3 py-2">Date</th>
                  <th scope="col" className="px-3 py-2">Robot</th>
                  <th scope="col" className="px-3 py-2 text-right">Distance</th>
                  <th scope="col" className="px-3 py-2 text-right">Duration</th>
                  <th scope="col" className="px-3 py-2 text-right">Avg speed</th>
                  <th scope="col" className="px-3 py-2 text-right">Lowest pack</th>
                  <th scope="col" className="px-3 py-2 text-right">Drops</th>
                  <th scope="col" className="px-3 py-2">Public · note</th>
                </tr>
              </thead>
              <tbody>
                {trips.map((trip) => (
                  <tr key={trip.id} className="border-b border-ink/20 align-top last:border-b-0">
                    <td className="px-3 py-2">
                      <Link href={`/app/trips/${trip.id}`} className="font-semibold underline underline-offset-2">
                        {dateFormat.format(new Date(trip.started_at))}
                      </Link>
                    </td>
                    <td className="px-3 py-2">{trip.robot_name}</td>
                    <td className="px-3 py-2 text-right font-display font-semibold tabular-nums">
                      {km(trip.distance_m)}
                      {trip.distance_m === best && best > 0 ? (
                        <span className="ml-1.5 bg-sun px-1 text-[10px] uppercase">Best</span>
                      ) : null}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{duration(trip.duration_s)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{kmhFromMps(trip.avg_speed_mps)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{volts(trip.min_motor_mv)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{trip.link_drops}</td>
                    <td className="px-3 py-2">
                      <TripControls id={trip.id} isPublic={trip.is_public} note={trip.note} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </main>
    </div>
  );
}
