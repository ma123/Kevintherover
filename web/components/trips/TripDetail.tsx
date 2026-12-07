"use client";

import type { RoutePin } from "@/components/mission/FleetMap";
import { MissionProgress } from "@/components/trips/MissionProgress";
import { RouteMap } from "@/components/trips/RouteMap";
import { TripChart } from "@/components/trips/TripChart";
import {
  duration,
  km,
  kmhFromMps,
  linkDropsOf,
  routeOf,
  seriesOf,
  volts,
  type TripPoint,
  type TripRow,
} from "@/lib/trips";

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-ink bg-white/60 px-2.5 py-1.5">
      <dt className="text-xs text-ink/80">{label}</dt>
      <dd className="font-display text-sm font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

export function TripDetail({ trip, points, truncated }: { trip: TripRow; points: TripPoint[]; truncated: boolean }) {
  const route = routeOf(points);
  const drops = linkDropsOf(points);
  const start = points.length ? Date.parse(points[0]!.ts) : 0;
  const pins: RoutePin[] = [
    ...(route.length ? [{ lat: route[0]![0], lon: route[0]![1], label: "Start", kind: "start" as const }] : []),
    ...(route.length > 1
      ? [{ lat: route[route.length - 1]![0], lon: route[route.length - 1]![1], label: "End", kind: "end" as const }]
      : []),
    ...drops.map((drop) => ({
      lat: drop.lat,
      lon: drop.lon,
      label: `Link dropped at ${duration((Date.parse(drop.ts) - start) / 1000)}`,
      kind: "drop" as const,
    })),
  ];
  const dropTimes = drops.map((drop) => (Date.parse(drop.ts) - start) / 1000);
  const speed = seriesOf(points, (i) => (points[i]!.speed_mps === null ? null : points[i]!.speed_mps! * 3.6));
  const motor = seriesOf(points, (i) => (points[i]!.motor_mv === null ? null : points[i]!.motor_mv! / 1000));
  const lowestPhone = points.reduce<number | null>(
    (low, p) => (p.phone_battery_pct === null ? low : low === null ? p.phone_battery_pct : Math.min(low, p.phone_battery_pct)),
    null,
  );

  return (
    <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="min-w-0 space-y-3">
        <section className="border-2 border-ink bg-cream" aria-label="Route">
          <RouteMap route={route} pins={pins} />
          {truncated ? (
            <p className="border-t-2 border-ink bg-sun px-3 py-1.5 text-sm" role="status">
              Long trip: only the first part of the samples is drawn.
            </p>
          ) : null}
        </section>
        <div className="grid gap-3 xl:grid-cols-2">
          <TripChart title="Speed" unit="km/h" series={speed} format={(v) => v.toFixed(1)} drops={dropTimes} floorAtZero />
          <TripChart title="Motor pack" unit="V" series={motor} format={(v) => v.toFixed(2)} drops={dropTimes} />
        </div>
      </div>
      <aside className="space-y-3">
        <section className="space-y-3 border-2 border-ink bg-cream p-3" aria-label="Summary">
          <MissionProgress meters={trip.distance_m} label="This trip" />
          <dl className="grid grid-cols-2 gap-1.5">
            <Stat label="Distance" value={km(trip.distance_m)} />
            <Stat label="Duration" value={duration(trip.duration_s)} />
            <Stat label="Moving" value={duration(trip.moving_s)} />
            <Stat label="Avg speed" value={kmhFromMps(trip.avg_speed_mps)} />
            <Stat label="Max speed" value={kmhFromMps(trip.max_speed_mps)} />
            <Stat label="Lowest pack" value={volts(trip.min_motor_mv)} />
            <Stat label="Lowest phone" value={lowestPhone === null ? "–" : `${lowestPhone}%`} />
            <Stat label="Link drops" value={String(trip.link_drops)} />
          </dl>
          {trip.note ? <p className="border-t border-ink/25 pt-2 text-sm">{trip.note}</p> : null}
        </section>
      </aside>
    </div>
  );
}
