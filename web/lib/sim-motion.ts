/** A pretend robot for the browser simulator. Heading 0 faces north and grows clockwise. */

export type SimPose = {
  lat: number;
  lon: number;
  headingDeg: number;
};

export const SIM_START: SimPose = {
  lat: 48.32,
  lon: 17.55,
  headingDeg: 20,
};

const MAX_SPEED_MPS = 1.4;
const WHEEL_BASE_M = 0.22;

export function stepPose(
  pose: SimPose,
  left: number,
  right: number,
  dtSec: number,
): SimPose {
  const dt = Math.max(0, dtSec);
  const l = Math.max(-100, Math.min(100, left)) / 100;
  const r = Math.max(-100, Math.min(100, right)) / 100;
  const forward = ((l + r) / 2) * MAX_SPEED_MPS;
  const omega = ((l - r) * MAX_SPEED_MPS) / WHEEL_BASE_M;
  const headingDeg = pose.headingDeg + (omega * dt * 180) / Math.PI;
  const headingRad = (headingDeg * Math.PI) / 180;
  const north = forward * Math.cos(headingRad) * dt;
  const east = forward * Math.sin(headingRad) * dt;
  const lat = pose.lat + north / 111_320;
  const lon = pose.lon + east / (111_320 * Math.cos((pose.lat * Math.PI) / 180));
  return { lat, lon, headingDeg };
}

export function metersBetween(
  a: { lat: number; lon: number },
  b: { lat: number; lon: number },
): number {
  const north = (b.lat - a.lat) * 111_320;
  const east =
    (b.lon - a.lon) * 111_320 * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(north, east);
}
