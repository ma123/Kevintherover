import Link from "@/shared/navigation/Link";
import { SiteHeader } from "@/components/SiteHeader";
import { MissionProgress } from "@/components/trips/MissionProgress";
import { TripControls } from "@/components/trips/TripControls";
import { bestDistance, duration, isIdleTrip, km, kmhFromMps, tripTotals, volts } from "@/lib/trips";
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
  const {
    loaded: { trips, error },
  } = await requireOperator((supabase) => ownTrips(supabase));
  const best = bestDistance(trips);
  const totals = tripTotals(trips);
  const idleCount = trips.filter(isIdleTrip).length;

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
            <MissionProgress meters={best} label="Best of the 3.9 km crossing" />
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
          <>
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="All trips">
              {[
                ["Trips", String(totals.count)],
                ["Driven", km(totals.distanceM)],
                ["On the road", duration(totals.durationS)],
                ["Moving", duration(totals.movingS)],
              ].map(([label, value]) => (
                <div key={label} className="border-2 border-ink bg-cream px-3 py-2">
                  <dt className="text-xs font-semibold uppercase tracking-[0.08em]">{label}</dt>
                  <dd className="font-display text-lg font-semibold tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
            {idleCount > 0 ? (
              <p className="text-xs text-ink/75">
                Greyed-out trips are stand-stills: Kevin was awake but drove less than 5 m.
              </p>
            ) : null}

            {/* Phones: one card per trip. */}
            <ul className="space-y-2 md:hidden">
              {trips.map((trip) => {
                const idle = isIdleTrip(trip);
                return (
                  <li key={trip.id} className={`border-2 border-ink bg-cream p-3 ${idle ? "opacity-60" : ""}`}>
                    <div className="flex items-baseline justify-between gap-2">
                      <Link href={`/app/trips/${trip.id}`} className="font-semibold underline underline-offset-2">
                        {dateFormat.format(new Date(trip.started_at))}
                      </Link>
                      <span className="text-sm">{trip.robot_name}</span>
                    </div>
                    <dl className="mt-2 grid grid-cols-3 gap-x-3 gap-y-1.5 text-sm">
                      <div>
                        <dt className="text-xs text-ink/75">Distance</dt>
                        <dd className="font-display font-semibold tabular-nums">
                          {km(trip.distance_m)}
                          {trip.distance_m === best && best > 0 ? (
                            <span className="ml-1 bg-sun px-1 text-[10px] uppercase">Best</span>
                          ) : null}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-ink/75">Duration</dt>
                        <dd className="tabular-nums">{duration(trip.duration_s)}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-ink/75">Moving</dt>
                        <dd className="tabular-nums">{duration(trip.moving_s)}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-ink/75">Avg moving</dt>
                        <dd className="tabular-nums">{kmhFromMps(trip.avg_speed_mps)}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-ink/75">Lowest pack</dt>
                        <dd className="tabular-nums">{volts(trip.min_motor_mv)}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-ink/75">Drops</dt>
                        <dd className="tabular-nums">{trip.link_drops}</dd>
                      </div>
                    </dl>
                    <div className="mt-3">
                      <TripControls id={trip.id} isPublic={trip.is_public} note={trip.note} />
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="hidden overflow-x-auto border-2 border-ink bg-cream md:block">
              <table className="w-full min-w-[60rem] text-left text-sm">
                <thead className="border-b-2 border-ink text-xs uppercase tracking-[0.08em]">
                  <tr>
                    <th scope="col" className="px-3 py-2">Date</th>
                    <th scope="col" className="px-3 py-2">Robot</th>
                    <th scope="col" className="px-3 py-2 text-right">Distance</th>
                    <th scope="col" className="px-3 py-2 text-right">Duration</th>
                    <th scope="col" className="px-3 py-2 text-right">Moving</th>
                    <th
                      scope="col"
                      className="px-3 py-2 text-right"
                      title="Distance over the time Kevin was actually moving, so stops don't drag it down."
                    >
                      Avg moving
                    </th>
                    <th scope="col" className="px-3 py-2 text-right">Lowest pack</th>
                    <th scope="col" className="px-3 py-2 text-right">Drops</th>
                    <th scope="col" className="px-3 py-2">Public · note</th>
                  </tr>
                </thead>
                <tbody>
                  {trips.map((trip) => (
                    <tr
                      key={trip.id}
                      className={`border-b border-ink/20 align-top last:border-b-0 ${isIdleTrip(trip) ? "text-ink/55" : ""}`}
                    >
                      <td className="px-3 py-2">
                        <Link href={`/app/trips/${trip.id}`} className="font-semibold underline underline-offset-2">
                          {dateFormat.format(new Date(trip.started_at))}
                        </Link>
                      </td>
                      <td className="px-3 py-2">{trip.robot_name}</td>
                      <td className="px-3 py-2 text-right font-display font-semibold tabular-nums">
                        {km(trip.distance_m)}
                        {trip.distance_m === best && best > 0 ? (
                          <span className="ml-1.5 bg-sun px-1 text-[10px] uppercase text-ink">Best</span>
                        ) : null}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{duration(trip.duration_s)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{duration(trip.moving_s)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{kmhFromMps(trip.avg_speed_mps)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{volts(trip.min_motor_mv)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{trip.link_drops}</td>
                      <td className="px-3 py-2 text-ink">
                        <TripControls id={trip.id} isPublic={trip.is_public} note={trip.note} />
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t-2 border-ink font-semibold">
                  <tr>
                    <th scope="row" className="px-3 py-2" colSpan={2}>
                      {totals.count} {totals.count === 1 ? "trip" : "trips"}
                    </th>
                    <td className="px-3 py-2 text-right font-display tabular-nums">{km(totals.distanceM)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{duration(totals.durationS)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{duration(totals.movingS)}</td>
                    <td colSpan={4} />
                  </tr>
                </tfoot>
              </table>
            </div>
          </>
        ) : null}
      </main>
    </div>
  );
}
