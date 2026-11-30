import type { TelemetryMessage } from "@/lib/protocol";
import { extraReadings, telemetryGroups, type Tone } from "@/lib/telemetry-view";

export const toneClass: Record<Tone, string> = {
  ok: "bg-white/60",
  warn: "bg-sun/45",
  bad: "bg-rust/45",
};

const toneLabel: Record<Tone, string> = { ok: "", warn: "Check", bad: "Act now" };

export function TelemetryPanel({
  telemetry,
  pingMs,
}: {
  telemetry: TelemetryMessage | null;
  pingMs: number | null;
}) {
  const groups = telemetryGroups(telemetry, pingMs);
  const extra = extraReadings(telemetry);

  return (
    <section className="border-2 border-ink bg-cream p-4" aria-labelledby="telemetry-title">
      <h2 id="telemetry-title" className="font-display text-xl font-semibold">
        Telemetry
      </h2>
      <div className="mt-3 space-y-4">
        {groups.map((group) => (
          <div key={group.title}>
            <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-ink/75">{group.title}</h3>
            <dl className="mt-1.5 grid grid-cols-2 gap-1.5">
              {group.rows.map((row) => (
                <div key={row.label} className={`border border-ink px-2.5 py-1.5 ${toneClass[row.tone]}`}>
                  <dt className="text-xs text-ink/80">
                    {row.label}
                    {row.tone !== "ok" ? <span className="sr-only"> ({toneLabel[row.tone]})</span> : null}
                  </dt>
                  <dd className="font-display text-sm font-semibold tabular-nums">{row.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer font-semibold">All sensors</summary>
        <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1">
          {extra.map((row) => (
            <div key={row.label} className="flex justify-between gap-2 border-b border-ink/15 py-0.5">
              <dt>{row.label}</dt>
              <dd className="text-right font-display font-semibold tabular-nums">{row.value}</dd>
            </div>
          ))}
        </dl>
      </details>
    </section>
  );
}
