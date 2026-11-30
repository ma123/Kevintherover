/** The crossing, in numbers. Update drivenKm after each real drive. */
export const mission = {
  totalKm: 3.9,
  drivenKm: 0,
  /** Target month. The exact day is announced in episode 14. */
  target: "May 2027",
  from: "Village A",
  to: "Village B",
} as const;

/** Share of the route driven, clamped to 0–100, for the route meter. */
export function routePercent(driven: number, total: number): number {
  if (!Number.isFinite(driven) || !Number.isFinite(total) || total <= 0) return 0;
  return Math.min(100, Math.max(0, (driven / total) * 100));
}

/** One decimal, the way the meter shows kilometres. */
export function formatKm(value: number): string {
  return (Number.isFinite(value) ? Math.max(0, value) : 0).toFixed(1);
}
