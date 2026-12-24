import Link from "@/shared/navigation/Link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { TripControls } from "@/components/trips/TripControls";
import { TripDetail } from "@/components/trips/TripDetail";
import { normalizeTripId, TRIP_COLUMNS } from "@/lib/trips";
import { requireOperator, tripPoints } from "../data";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Trip",
  robots: { index: false, follow: false },
};

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "full",
  timeStyle: "short",
  timeZone: "Europe/Bratislava",
});

export default async function TripPage({ params }: { params: Promise<{ id: string }> }) {
  const id = normalizeTripId((await params).id);
  if (!id) notFound();
  // Robots, the trip and its points load together. Points of a trip that is not the
  // operator's come back empty under RLS, and the page is a 404 below anyway.
  const {
    loaded: [{ data: robots }, { data: trip, error }, { points, truncated, error: pointsError }],
  } = await requireOperator((supabase) =>
    Promise.all([
      supabase.from("robots").select("id, name"),
      supabase.from("trips").select(`${TRIP_COLUMNS}, robot_id`).eq("id", id).maybeSingle(),
      tripPoints(supabase, id),
    ]),
  );
  const owned = new Map((robots ?? []).map((robot) => [robot.id, robot.name]));
  if (error) console.error("trip load failed", error);
  // Someone else's public trip is readable, but this page is for the owner.
  if (!trip || !owned.has(trip.robot_id)) notFound();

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
      <main id="main" className="mx-auto w-full max-w-[1400px] flex-1 space-y-3 px-3 py-4 sm:px-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <Link href="/app/trips" className="text-sm font-semibold underline underline-offset-2">
              ← All trips
            </Link>
            <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight">
              {owned.get(trip.robot_id)} · {dateFormat.format(new Date(trip.started_at))}
            </h1>
          </div>
          <div className="w-full max-w-md">
            <TripControls id={trip.id} isPublic={trip.is_public} note={trip.note} />
          </div>
        </div>
        {pointsError ? (
          <p className="border-2 border-ink bg-rust px-3 py-2" role="alert">
            I couldn&apos;t load all the samples. Refresh the page.
          </p>
        ) : null}
        <TripDetail trip={trip} points={points} truncated={truncated} />
      </main>
    </div>
  );
}
