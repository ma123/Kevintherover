"use client";

import { useId, useMemo, useRef, useState } from "react";
import { duration, type SeriesPoint } from "@/lib/trips";

const W = 480;
const H = 170;
const PAD = { top: 12, right: 10, bottom: 26, left: 42 };

function niceTicks(min: number, max: number, count = 4): number[] {
  if (max <= min) return [min];
  const raw = (max - min) / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= raw) ?? raw;
  const ticks: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + step * 1e-9; v += step) ticks.push(Number(v.toFixed(6)));
  return ticks;
}

/**
 * One measure over the trip, one axis. Speed and motor voltage are separate charts on
 * purpose: two scales on one chart would invite a false comparison. The crosshair snaps
 * to the nearest sample; link drops are marked along the bottom.
 */
export function TripChart({
  title,
  unit,
  series,
  format,
  drops = [],
  floorAtZero = false,
}: {
  title: string;
  unit: string;
  series: SeriesPoint[];
  format: (value: number) => string;
  /** Seconds since the start where the link dropped. */
  drops?: number[];
  floorAtZero?: boolean;
}) {
  const id = useId();
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);

  const geometry = useMemo(() => {
    if (series.length === 0) return null;
    const tMax = Math.max(series[series.length - 1]!.t, 1);
    let vMin = Math.min(...series.map((p) => p.v));
    let vMax = Math.max(...series.map((p) => p.v));
    if (floorAtZero) vMin = 0;
    if (vMax === vMin) {
      vMax += 1;
      vMin = floorAtZero ? 0 : vMin - 1;
    }
    const pad = (vMax - vMin) * 0.08;
    const lo = floorAtZero ? 0 : vMin - pad;
    const hi = vMax + pad;
    const x = (t: number) => PAD.left + (t / tMax) * (W - PAD.left - PAD.right);
    const y = (v: number) => PAD.top + (1 - (v - lo) / (hi - lo)) * (H - PAD.top - PAD.bottom);
    const path = series.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join("");
    return { tMax, lo, hi, x, y, path, ticks: niceTicks(lo, hi) };
  }, [series, floorAtZero]);

  if (!geometry) {
    return (
      <figure className="border-2 border-ink bg-cream p-3">
        <figcaption className="font-display text-sm font-semibold">{title}</figcaption>
        <p className="mt-2 text-sm text-ink/75">No readings in this trip.</p>
      </figure>
    );
  }

  const { x, y, path, ticks, tMax } = geometry;
  const point = hover === null ? null : series[hover];

  function nearest(clientX: number) {
    const svg = svgRef.current;
    if (!svg) return;
    const box = svg.getBoundingClientRect();
    const t = ((clientX - box.left) / box.width * W - PAD.left) / (W - PAD.left - PAD.right) * tMax;
    let best = 0;
    for (let i = 1; i < series.length; i += 1) {
      if (Math.abs(series[i]!.t - t) < Math.abs(series[best]!.t - t)) best = i;
    }
    setHover(best);
  }

  const values = series.map((p) => p.v);
  const summary = `${title}: from ${format(Math.min(...values))} to ${format(Math.max(...values))} over ${duration(tMax)}.`;

  return (
    <figure className="border-2 border-ink bg-cream p-3" aria-labelledby={`${id}-title`}>
      <div className="flex items-baseline justify-between gap-2">
        <figcaption id={`${id}-title`} className="font-display text-sm font-semibold">
          {title} <span className="font-normal text-ink/70">({unit})</span>
        </figcaption>
        <span className="text-xs tabular-nums text-ink/80" aria-live="polite">
          {point ? (
            <>
              <strong className="font-semibold text-ink">{format(point.v)}</strong> at {duration(point.t)}
            </>
          ) : (
            "Hover or use arrow keys"
          )}
        </span>
      </div>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="mt-2 block h-auto w-full touch-none select-none"
        role="img"
        aria-label={summary}
        tabIndex={0}
        onPointerMove={(event) => nearest(event.clientX)}
        onPointerLeave={() => setHover(null)}
        onKeyDown={(event) => {
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          event.preventDefault();
          const step = Math.max(1, Math.round(series.length / 60));
          setHover((current) => {
            const from = current ?? (event.key === "ArrowRight" ? -1 : series.length);
            const next = from + (event.key === "ArrowRight" ? step : -step);
            return Math.max(0, Math.min(series.length - 1, next));
          });
        }}
        onBlur={() => setHover(null)}
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(tick)} y2={y(tick)} stroke="#141414" strokeOpacity={0.12} />
            <text x={PAD.left - 6} y={y(tick) + 4} textAnchor="end" fontSize="12" fill="#141414" fillOpacity={0.75}>
              {format(tick)}
            </text>
          </g>
        ))}
        <line x1={PAD.left} x2={W - PAD.right} y1={H - PAD.bottom} y2={H - PAD.bottom} stroke="#141414" strokeOpacity={0.4} />
        <text x={PAD.left} y={H - 8} fontSize="12" fill="#141414" fillOpacity={0.75}>
          0
        </text>
        <text x={W - PAD.right} y={H - 8} textAnchor="end" fontSize="12" fill="#141414" fillOpacity={0.75}>
          {duration(tMax)}
        </text>
        {drops.map((t, index) => (
          <g key={`${t}-${index}`}>
            <line x1={x(t)} x2={x(t)} y1={PAD.top} y2={H - PAD.bottom} stroke="#C8743A" strokeWidth={1.5} strokeDasharray="3 3" />
            <path d={`M${x(t) - 5},${H - PAD.bottom + 1} L${x(t) + 5},${H - PAD.bottom + 1} L${x(t)},${H - PAD.bottom - 7} Z`} fill="#C8743A" stroke="#141414" strokeWidth={1} />
          </g>
        ))}
        <path d={path} fill="none" stroke="#2E5E3E" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {point ? (
          <g pointerEvents="none">
            <line x1={x(point.t)} x2={x(point.t)} y1={PAD.top} y2={H - PAD.bottom} stroke="#141414" strokeOpacity={0.5} />
            <circle cx={x(point.t)} cy={y(point.v)} r={4.5} fill="#2E5E3E" stroke="#F4EFE4" strokeWidth={2} />
          </g>
        ) : null}
      </svg>
      {drops.length > 0 ? (
        <p className="mt-1 flex items-center gap-1.5 text-xs text-ink/80">
          <svg width="12" height="10" aria-hidden="true">
            <path d="M1,9 L11,9 L6,1 Z" fill="#C8743A" stroke="#141414" />
          </svg>
          Link dropped ({drops.length})
        </p>
      ) : null}
      <details className="mt-1 text-xs">
        <summary className="cursor-pointer">Table</summary>
        <table className="mt-1 w-full text-left tabular-nums">
          <thead>
            <tr>
              <th className="font-semibold">Time</th>
              <th className="font-semibold">{title}</th>
            </tr>
          </thead>
          <tbody>
            {series
              .filter((_, i) => i % Math.max(1, Math.round(series.length / 40)) === 0)
              .map((p) => (
                <tr key={p.t}>
                  <td>{duration(p.t)}</td>
                  <td>{format(p.v)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
