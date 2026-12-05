"use client";

import { useEffect, useState } from "react";
import type { BoardSample, NearbyBoard } from "@/lib/protocol";

/** How long a pick shows as "connecting" before the buttons come back. */
const PICK_WAIT_MS = 15_000;

function signal(rssi: number): { bars: number; label: string } {
  if (rssi >= -60) return { bars: 3, label: "strong signal" };
  if (rssi >= -75) return { bars: 2, label: "fair signal" };
  return { bars: 1, label: "weak signal" };
}

function SignalBars({ rssi }: { rssi: number }) {
  const { bars, label } = signal(rssi);
  return (
    <span className="inline-flex items-end gap-0.5" role="img" aria-label={`${label}, ${rssi} dBm`}>
      {[1, 2, 3].map((bar) => (
        <span
          key={bar}
          className={`w-1.5 border border-ink ${bar <= bars ? "bg-ink" : "bg-transparent"}`}
          style={{ height: `${bar * 5 + 2}px` }}
        />
      ))}
    </span>
  );
}

/**
 * Shown while the phone has no motor board. Lists every Bluetooth LE device the phone
 * hears, refreshed with each telemetry message, so the operator can connect one the
 * phone doesn't recognise on its own.
 */
export function BoardPicker({
  board,
  live,
  robotName,
  onPick,
}: {
  board: BoardSample | undefined;
  live: boolean;
  robotName: string;
  onPick: (id: string) => boolean;
}) {
  const [pending, setPending] = useState<string | null>(null);

  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => setPending(null), PICK_WAIT_MS);
    return () => clearTimeout(timer);
  }, [pending]);

  const connected = board?.ble === "connected";
  useEffect(() => {
    if (connected) setPending(null);
  }, [connected]);

  if (!board || connected) return null;

  const nearby: NearbyBoard[] = board.nearby;
  const pendingName = pending ? (nearby.find((item) => item.id === pending)?.name ?? pending) : null;

  return (
    <section className="border-2 border-ink bg-cream p-4" aria-labelledby="board-picker-title">
      <h2 id="board-picker-title" className="font-display text-xl font-semibold">
        Bluetooth near {robotName}
      </h2>
      {board.ble === "off" ? (
        <p className="mt-2 text-sm">Bluetooth is off on the phone. Turn it on there to find the motor board.</p>
      ) : (
        <p className="mt-2 text-sm">
          {pendingName
            ? `Connecting to ${pendingName}…`
            : "No motor board yet. Pick the one Kevin should drive with; the phone remembers it."}
        </p>
      )}
      {board.ble !== "off" && nearby.length === 0 ? (
        <p className="mt-3 border border-dashed border-ink px-3 py-2 text-sm" aria-live="polite">
          Listening… no Bluetooth devices heard yet.
        </p>
      ) : null}
      {nearby.length > 0 ? (
        <ul className="mt-3 space-y-1.5" aria-live="polite">
          {nearby.map((item) => (
            <li key={item.id} className="flex items-center gap-3 border border-ink bg-white/60 px-3 py-2">
              <SignalBars rssi={item.rssi} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-sm font-semibold">
                  {item.name ?? "Unnamed device"}
                  {item.known ? (
                    <span className="ml-2 bg-field px-1.5 py-0.5 text-xs font-normal text-cream">Known board</span>
                  ) : null}
                </p>
                <p className="font-mono text-xs text-ink/70">{item.id}</p>
              </div>
              <button
                type="button"
                disabled={!live || pending !== null}
                onClick={() => {
                  if (onPick(item.id)) setPending(item.id);
                }}
                aria-label={`Connect to ${item.name ?? "unnamed device"} ${item.id}`}
                className="min-h-11 shrink-0 border-2 border-ink bg-sun px-3 font-display text-sm font-semibold hover:bg-cream disabled:cursor-not-allowed disabled:opacity-50"
              >
                {pending === item.id ? "Connecting…" : "Connect"}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {!live ? <p className="mt-2 text-xs text-ink/75">Connect to Kevin first to pick a board.</p> : null}
    </section>
  );
}
