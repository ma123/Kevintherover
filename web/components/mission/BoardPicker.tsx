"use client";

import { useEffect, useState } from "react";
import {
  boardChoices,
  boardLabel,
  planAssign,
  planSwap,
  shortId,
  type BoardPlan,
  type RobotBoards,
} from "@/lib/boards";

/** How long a pick shows as "connecting" before the buttons come back. */
const PICK_WAIT_MS = 15_000;

function signal(rssi: number): { bars: number; label: string } {
  if (rssi >= -60) return { bars: 3, label: "strong signal" };
  if (rssi >= -75) return { bars: 2, label: "fair signal" };
  return { bars: 1, label: "weak signal" };
}

function SignalBars({ rssi }: { rssi: number | null }) {
  if (rssi === null) {
    return (
      <span className="inline-flex w-[22px] justify-center text-xs text-ink/60" aria-label="not heard by this phone">
        –
      </span>
    );
  }
  const { bars, label } = signal(rssi);
  return (
    <span className="inline-flex items-end gap-0.5" role="img" aria-label={`${label}, ${rssi} dBm`}>
      {[1, 2, 3].map((bar) => (
        <span
          key={bar}
          className={`w-1.5 border border-ink ${bar <= bars ? "bg-ink" : "bg-transparent"}`}
          style={{ height: `${bar * 4 + 2}px` }}
        />
      ))}
    </span>
  );
}

type Pending = { robotId: string; boardId: string } | null;

/**
 * Which phone drives with which motor board. Two robots side by side hear each other's
 * boards, so the operator picks: connect a free board, take one from another robot, swap
 * the two, or release a board so the other robot can have it.
 */
export function BoardPicker({
  robots,
  selectedId,
  onPlan,
  onSearch,
  onRelease,
}: {
  robots: RobotBoards[];
  selectedId: string;
  /** Carry out a plan: release first, then connect. Returns false when nothing could be sent. */
  onPlan: (plan: BoardPlan) => boolean;
  onSearch: (robotId: string) => boolean;
  onRelease: (robotId: string) => boolean;
}) {
  const [pending, setPending] = useState<Pending>(null);
  const [browsing, setBrowsing] = useState(false);

  const self = robots.find((robot) => robot.id === selectedId);
  const board = self?.board;
  const live = self?.live ?? false;
  const connected = board?.ble === "connected";

  useEffect(() => {
    if (!pending) return;
    const timer = window.setTimeout(() => setPending(null), PICK_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [pending]);

  // The pick landed once the robot reports that board.
  const landed = pending ? robots.find((robot) => robot.id === pending.robotId)?.board?.id === pending.boardId : false;
  useEffect(() => {
    if (landed) {
      setPending(null);
      setBrowsing(false);
    }
  }, [landed]);

  useEffect(() => setBrowsing(false), [selectedId]);

  if (!self) return null;

  const choices = boardChoices(selectedId, robots);
  const others = robots.filter((robot) => robot.id !== selectedId);
  const swapWith = others.length === 1 ? others[0] : undefined;
  const swap = swapWith ? planSwap(robots, selectedId, swapWith.id) : null;
  const showList = !connected || browsing;
  const busy = pending !== null;

  function run(plan: BoardPlan, target: Pending) {
    if (onPlan(plan)) setPending(target);
  }

  function browse() {
    if (browsing) {
      setBrowsing(false);
      return;
    }
    onSearch(selectedId);
    setBrowsing(true);
  }

  let status: string;
  if (!board) status = live ? "Waiting for the phone's report…" : "Connect to the robot first.";
  else if (board.ble === "off") status = "Bluetooth is off on the phone. Turn it on there.";
  else if (connected) status = "";
  else if (pending?.robotId === selectedId) status = "Connecting…";
  else if (board.manual) status = "Released. Pick the board this robot should drive with.";
  else status = "Looking for its board. Pick one below if it doesn't find it.";

  return (
    <section className="border-2 border-ink bg-cream" aria-labelledby="board-title">
      <div className="flex items-center justify-between gap-2 border-b-2 border-ink px-3 py-2">
        <h2 id="board-title" className="font-display text-lg font-semibold">
          Motor board
        </h2>
        <span className="truncate text-xs">{self.name}</span>
      </div>

      <div className="space-y-2 p-3">
        {connected && board ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full border border-ink bg-mint" />
            <span className="min-w-0 flex-1 truncate font-display text-sm font-semibold">
              {board.id ? boardLabel(board.name, board.id) : (board.name ?? "Connected")}
            </span>
            <button
              type="button"
              onClick={browse}
              disabled={!live || busy}
              aria-expanded={browsing}
              className="min-h-9 border-2 border-ink bg-white/60 px-2.5 text-xs font-semibold hover:bg-sun/40 disabled:opacity-50"
            >
              {browsing ? "Close" : "Switch…"}
            </button>
            <button
              type="button"
              onClick={() => onRelease(selectedId)}
              disabled={!live || busy}
              title="Disconnect and forget this board, so another robot can take it"
              className="min-h-9 border-2 border-ink bg-white/60 px-2.5 text-xs font-semibold hover:bg-rust disabled:opacity-50"
            >
              Release
            </button>
          </div>
        ) : (
          <p className="text-sm" aria-live="polite">
            {status}
          </p>
        )}

        {showList && board && board.ble !== "off" ? (
          choices.length === 0 ? (
            <p className="border border-dashed border-ink px-3 py-2 text-xs" aria-live="polite">
              Listening… no other Bluetooth devices heard yet.
            </p>
          ) : (
            <ul className="max-h-64 space-y-1 overflow-y-auto" aria-live="polite">
              {choices.map((item) => {
                const mine = pending?.robotId === selectedId && pending.boardId === item.id;
                return (
                  <li key={item.id} className="flex items-center gap-2 border border-ink bg-white/60 px-2 py-1.5">
                    <SignalBars rssi={item.rssi} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">
                        {item.name ?? "Unnamed"}{" "}
                        <span className="font-mono text-xs font-normal text-ink/70">{shortId(item.id)}</span>
                      </p>
                      <p className="truncate text-[11px] text-ink/75">
                        {item.owner ? `Driving ${item.owner.name}` : item.known ? "Auto-connects" : item.id}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={!live || busy}
                      onClick={() =>
                        run(planAssign(robots, selectedId, item.id), { robotId: selectedId, boardId: item.id })
                      }
                      aria-label={
                        item.owner
                          ? `Take ${item.name ?? "board"} ${item.id} from ${item.owner.name}`
                          : `Connect to ${item.name ?? "unnamed device"} ${item.id}`
                      }
                      className={`min-h-9 shrink-0 border-2 border-ink px-2.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${
                        item.owner ? "bg-white hover:bg-rust" : "bg-sun hover:bg-cream"
                      }`}
                    >
                      {mine ? "Connecting…" : item.owner ? "Take" : "Connect"}
                    </button>
                  </li>
                );
              })}
            </ul>
          )
        ) : null}

        {others.length > 0 ? (
          <div className="border-t border-ink/25 pt-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink/75">Fleet pairing</p>
            <ul className="mt-1 space-y-0.5 text-xs">
              {robots.map((robot) => {
                const own = robot.board;
                const label =
                  own?.ble === "connected"
                    ? own.id
                      ? boardLabel(own.name, own.id)
                      : (own.name ?? "board")
                    : !robot.live
                      ? "not connected"
                      : own?.manual
                        ? "waiting for a pick"
                        : "no board";
                return (
                  <li key={robot.id} className="flex justify-between gap-2">
                    <span className={`truncate ${robot.id === selectedId ? "font-semibold" : ""}`}>{robot.name}</span>
                    <span className="truncate font-mono">{label}</span>
                  </li>
                );
              })}
            </ul>
            {swap && swapWith ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => run(swap, swap.connect[0] ?? null)}
                className="mt-2 min-h-9 w-full border-2 border-ink bg-white/60 px-2 text-xs font-semibold hover:bg-sun/40 disabled:opacity-50"
              >
                Swap boards with {swapWith.name}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
