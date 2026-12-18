"use client";

import { useState } from "react";
import { autoProgress, autoReason, autoSpeed } from "@/lib/auto";
import type { AutoSample, GpsFix } from "@/lib/protocol";
import { ROUTE_MAX_POINTS, routeMeters, routeProblem, routeWire, type RoutePoint } from "@/lib/route";
import type { AutoRequest } from "@/lib/rtc/RobotConnection";
import type { ConnectionSnapshot } from "@/lib/rtc/snapshot";

const button =
  "min-h-11 border-2 border-ink px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40";
const quiet = `${button} bg-white/60 hover:bg-sun/40`;
const strong = `${button} bg-ink text-cream hover:bg-field`;
const stopClass = `${button} bg-[#9f1d1d] text-cream hover:bg-[#7f1717]`;

/**
 * Under the map: put down points, check them, send Kevin. Pause and Stop are here too, so
 * on a phone nobody has to scroll up to the picture to stop him.
 */
export function RoutePlanner({
  name,
  auto,
  ask,
  gps,
  limitPct,
  planning,
  points,
  onPlanning,
  onPoints,
  onRequest,
  onStop,
}: {
  name: string;
  auto: AutoSample;
  ask: ConnectionSnapshot["autoAsk"];
  gps: GpsFix | null;
  limitPct: number;
  planning: boolean;
  points: RoutePoint[];
  onPlanning: (on: boolean) => void;
  onPoints: (points: RoutePoint[]) => void;
  onRequest: (request: AutoRequest) => void;
  onStop: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const waiting = ask === "waiting";
  const box = "border-t-2 border-ink px-3 py-2.5 text-sm";

  if (!auto.routes) {
    return <p className={box}>Update the Kevin app on the phone to send {name} along points on the map.</p>;
  }

  if (auto.mode === "auto") {
    return (
      <div key="auto" className={`${box} bg-rust/40`}>
        <p>{autoProgress(auto)}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" className={quiet} disabled={waiting} onClick={() => onRequest({ action: "pause" })}>
            Pause
          </button>
          <button type="button" className={stopClass} onClick={onStop}>
            Stop
          </button>
        </div>
      </div>
    );
  }

  if (auto.canResume) {
    return (
      <div key="resume" className={`${box} bg-sun/40`}>
        <p>{autoReason(auto.reason) ?? "Waiting for you."}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" className={strong} disabled={waiting} onClick={() => onRequest({ action: "resume" })}>
            {waiting ? "Asking…" : auto.points ? `Continue to point ${auto.point ?? 1}` : "Continue"}
          </button>
          <button type="button" className={quiet} onClick={onStop}>
            End it
          </button>
        </div>
      </div>
    );
  }

  if (!planning) {
    return (
      <div key="closed" className={box}>
        <button type="button" className={quiet} onClick={() => onPlanning(true)}>
          {points.length > 0 ? "Edit the route" : "Plan a route"}
        </button>
      </div>
    );
  }

  const problem = routeProblem(gps, points);
  const speed = Math.max(25, autoSpeed(limitPct));
  const meters = gps ? Math.round(routeMeters(gps, points)) : 0;

  if ((confirming || waiting) && !problem) {
    return (
      <div key="confirm" className={box}>
        <p>
          {name} drives {meters} m through {points.length} {points.length === 1 ? "point" : "points"} at {speed}%.{" "}
          {auto.north ? "" : "First he goes up to 10 m straight ahead, wherever he faces, to find north. "}
          <strong>He can&apos;t see obstacles, roads, water, or people</strong>, and GPS can be 5 m off. Is the whole way
          clear?
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            type="button"
            className={strong}
            disabled={waiting}
            onClick={() => {
              setConfirming(false);
              onRequest({ action: "start", speed, route: routeWire(points) });
            }}
          >
            {waiting ? "Asking…" : "Start"}
          </button>
          <button
            type="button"
            className={quiet}
            onClick={() => {
              setConfirming(false);
              if (waiting) onStop();
            }}
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  const reason = ask === "failed" ? "Kevin didn't answer. I sent a stop to be safe." : autoReason(auto.reason);
  return (
    <div key="plan" className={box}>
      {reason ? <p className="mb-1 font-semibold">{reason}</p> : null}
      <p role="status">
        {problem ?? `${points.length} ${points.length === 1 ? "point" : "points"} · ${meters} m`}
        {points.length >= ROUTE_MAX_POINTS ? " · That's all the points he takes." : ""}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className={strong} disabled={problem !== null} onClick={() => setConfirming(true)}>
          Drive it…
        </button>
        <button type="button" className={quiet} disabled={points.length === 0} onClick={() => onPoints(points.slice(0, -1))}>
          Undo
        </button>
        <button type="button" className={quiet} disabled={points.length === 0} onClick={() => onPoints([])}>
          Clear
        </button>
        <button type="button" className={quiet} onClick={() => onPlanning(false)}>
          Close
        </button>
      </div>
    </div>
  );
}
