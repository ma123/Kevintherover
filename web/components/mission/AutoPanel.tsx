"use client";

import { useState } from "react";
import { AUTO_SECONDS, autoProgress, autoReason, autoSpeed } from "@/lib/auto";
import type { AutoMode, AutoSample } from "@/lib/protocol";
import type { AutoRequest } from "@/lib/rtc/RobotConnection";
import type { ConnectionSnapshot } from "@/lib/rtc/snapshot";

const badge: Record<AutoMode, { text: string; className: string }> = {
  manual: { text: "MANUAL", className: "bg-cream text-ink" },
  auto: { text: "AUTO", className: "bg-rust text-ink" },
  paused: { text: "PAUSED", className: "bg-sun text-ink" },
};

/** Who drives, on the picture. */
export function ModeBadge({ auto }: { auto: AutoSample }) {
  const { text, className } = badge[auto.mode];
  return (
    <span className={`border-2 border-ink px-2 py-0.5 font-display font-semibold ${className}`}>
      {text}
      {auto.mode === "auto" ? (
        <span className="tabular-nums">{auto.points ? ` · ${auto.point}/${auto.points}` : ` · ${auto.secondsLeft} s`}</span>
      ) : null}
    </span>
  );
}

const button =
  "min-h-11 border-2 border-ink px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40";
const quiet = `${button} bg-white/60 hover:bg-sun/40`;
const strong = `${button} bg-ink text-cream hover:bg-field`;
const stopClass = `${button} bg-[#9f1d1d] text-cream hover:bg-[#7f1717]`;

/**
 * Manual or Auto. Into Auto takes two presses, out of it one, or any touch of the driving
 * controls. Shows what the phone says, never what was only asked for.
 */
export function AutoPanel({
  name,
  auto,
  ask,
  limitPct,
  onRequest,
  onStop,
}: {
  name: string;
  auto: AutoSample | null;
  ask: ConnectionSnapshot["autoAsk"];
  limitPct: number;
  onRequest: (request: AutoRequest) => void;
  onStop: () => void;
}) {
  const [seconds, setSeconds] = useState<number>(AUTO_SECONDS[0]);
  const [confirming, setConfirming] = useState(false);
  const waiting = ask === "waiting";
  const speed = autoSpeed(limitPct);

  if (!auto) return null;

  const reason = autoReason(auto.reason);
  // Keys keep React from turning one button into another under a finger or the focus.
  const buttons =
    auto.mode === "auto" ? (
      <div key="auto" className="flex flex-wrap items-center gap-2">
        <button type="button" className={quiet} disabled={waiting} onClick={() => onRequest({ action: "pause" })}>
          Pause
        </button>
        <button type="button" className={stopClass} onClick={onStop}>
          Stop
        </button>
      </div>
    ) : auto.canResume ? (
      <div key="resume" className="flex flex-wrap items-center gap-2">
        <button type="button" className={strong} disabled={waiting} onClick={() => onRequest({ action: "resume" })}>
          {waiting ? "Asking…" : auto.points ? `Continue to point ${auto.point ?? 1}` : `Continue · ${auto.secondsLeft} s left`}
        </button>
        <button type="button" className={quiet} onClick={onStop}>
          End it
        </button>
      </div>
    ) : confirming || waiting ? (
      <div key="confirm" className="flex flex-wrap items-center gap-2">
        <span className="text-sm">
          {name} drives straight ahead for {seconds} s at {speed}%. He can&apos;t see obstacles and pauses if you leave this page. Is the way clear?
        </span>
        <button
          type="button"
          className={strong}
          disabled={waiting}
          onClick={() => {
            setConfirming(false);
            onRequest({ action: "start", speed, seconds });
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
    ) : (
      <div key="manual" className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="How long to drive straight" className="flex border-2 border-ink">
          {AUTO_SECONDS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={seconds === option}
              onClick={() => setSeconds(option)}
              className={`min-h-10 border-ink px-3 text-sm font-semibold not-first:border-l-2 ${
                seconds === option ? "bg-ink text-cream" : "bg-white/60 hover:bg-sun/40"
              }`}
            >
              {option} s
            </button>
          ))}
        </div>
        <button type="button" className={quiet} onClick={() => setConfirming(true)}>
          Drive straight…
        </button>
      </div>
    );

  return (
    <section
      aria-label="Auto"
      className={`flex flex-wrap items-center gap-x-4 gap-y-2 border-t-2 border-ink px-4 py-2.5 ${
        auto.mode === "auto" ? "bg-rust/40" : auto.mode === "paused" ? "bg-sun/40" : ""
      }`}
    >
      <p className="text-sm">
        <strong className="font-display tracking-wide">{badge[auto.mode].text}</strong>
        <span role="status">
          {auto.mode === "auto"
            ? ` · ${autoProgress(auto)} Touch the controls to take over.`
            : ask === "failed"
              ? " · Kevin didn't answer. I sent a stop to be safe."
              : reason
                ? ` · ${reason}`
                : ""}
        </span>
      </p>
      {buttons}
    </section>
  );
}
