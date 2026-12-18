import type { EyeUse } from "./protocol.ts";

/** The phone stops at 0.8 m and slows down at 2.5 m (Pilot.kt). */
export const STOP_ROOM_M = 0.8;
export const SLOW_ROOM_M = 2.5;
/** The phone looks no further than this (Clearance.kt). */
export const FAR_M = 8;

export const EYE_USES: { use: EyeUse; label: string; text: string }[] = [
  { use: "off", label: "Off.", text: "The camera is only for you." },
  { use: "watch", label: "Watch.", text: "He shows and logs what he sees, and drives as if blind." },
  { use: "brake", label: "Brake.", text: "In Auto he slows down and stops in front of what he sees." },
];

export function viewTone(meters: number | undefined): "clear" | "near" | "blocked" {
  if (meters === undefined || meters >= SLOW_ROOM_M) return "clear";
  return meters < STOP_ROOM_M ? "blocked" : "near";
}

export function metersText(meters: number | undefined): string {
  if (meters === undefined) return "—";
  return meters >= FAR_M ? `${FAR_M}+ m` : `${meters.toFixed(1)} m`;
}
