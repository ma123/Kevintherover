import { km, MISSION_M, missionPercent } from "@/lib/trips";

/** "1.24 / 3.90 km" with a bar: how much of the crossing a distance covers. */
export function MissionProgress({ meters, label = "Of the 3.9 km crossing" }: { meters: number; label?: string }) {
  const percent = missionPercent(meters);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="text-xs font-semibold uppercase tracking-[0.1em]">{label}</span>
        <span className="font-display font-semibold tabular-nums">
          {(meters / 1000).toFixed(2)} / {km(MISSION_M)}
        </span>
      </div>
      <div
        className="mt-1 h-3 border-2 border-ink bg-white/60"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={MISSION_M}
        aria-valuenow={Math.round(Math.min(meters, MISSION_M))}
        aria-valuetext={`${km(meters)} of ${km(MISSION_M)}`}
      >
        <div className="h-full bg-field" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
