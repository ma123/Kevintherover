/** The crossing, in numbers. Update drivenKm after each real drive. */
export const mission = {
  totalKm: 3.9,
  drivenKm: 0.03,
  /** Target month. The exact day is announced in episode 15. */
  target: "May 2027",
  from: "Village A",
  to: "Village B",
} as const;

/** Share of the route driven, clamped to 0–100, for the route meter. */
export function routePercent(driven: number, total: number): number {
  if (!Number.isFinite(driven) || !Number.isFinite(total) || total <= 0) return 0;
  return Math.min(100, Math.max(0, (driven / total) * 100));
}

/**
 * Kilometres the way the meter shows them: one decimal, or two under 1 km so the first
 * metres do not read as 0.0.
 */
export function formatKm(value: number): string {
  const km = Number.isFinite(value) ? Math.max(0, value) : 0;
  return km > 0 && km < 1 ? km.toFixed(2) : km.toFixed(1);
}
