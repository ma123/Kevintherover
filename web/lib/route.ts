/** Planning a route on the map. The phone checks the same limits again (Route.kt, Pilot.kt). */

import { metersBetween } from "./sim-motion.ts";

export type RoutePoint = { lat: number; lon: number };

export const ROUTE_MAX_POINTS = 20;
export const ROUTE_MAX_LEG_M = 100;
export const ROUTE_MAX_TOTAL_M = 300;
/** Closer than this the phone counts a point as reached: GPS is no better. */
export const ROUTE_ARRIVE_M = 3;
/** The phone refuses GPS worse than this. */
export const ROUTE_MAX_ACC_M = 8;

export function legMeters(start: RoutePoint, points: readonly RoutePoint[]): number[] {
  return points.map((point, index) => metersBetween(index === 0 ? start : (points[index - 1] ?? start), point));
}

export function routeMeters(start: RoutePoint, points: readonly RoutePoint[]): number {
  return legMeters(start, points).reduce((sum, meters) => sum + meters, 0);
}

/** Why this route can't start, in words for the operator. Null when it can. */
export function routeProblem(gps: (RoutePoint & { acc: number; fix: boolean }) | null, points: readonly RoutePoint[]): string | null {
  if (points.length === 0) return "Tap the map to add the first point.";
  if (!gps?.fix) return "Waiting for a GPS fix.";
  if (gps.acc > ROUTE_MAX_ACC_M) return `GPS is only good to ${Math.round(gps.acc)} m. It needs ${ROUTE_MAX_ACC_M} m or better.`;
  const legs = legMeters(gps, points);
  const long = legs.findIndex((meters) => meters > ROUTE_MAX_LEG_M);
  if (long === 0) return `Point 1 is ${Math.round(legs[0] ?? 0)} m from Kevin. At most ${ROUTE_MAX_LEG_M} m.`;
  if (long > 0) return `Points ${long} and ${long + 1} are more than ${ROUTE_MAX_LEG_M} m apart.`;
  const total = legs.reduce((sum, meters) => sum + meters, 0);
  if (total > ROUTE_MAX_TOTAL_M) return `The route is ${Math.round(total)} m. At most ${ROUTE_MAX_TOTAL_M} m.`;
  return null;
}

/** 6 decimals is 10 cm, and keeps 20 points in one network packet. */
export function routeWire(points: readonly RoutePoint[]): [number, number][] {
  return points.map((point) => [Number(point.lat.toFixed(6)), Number(point.lon.toFixed(6))]);
}
