"use client";

import { useEffect, useId, useState } from "react";
import { CROSSING_KM } from "@/lib/tools/calc";
import { fmt, Note } from "./fields";

type Counts = { km: number; count: number }[];

type State =
  | { kind: "loading" }
  | { kind: "ready"; counts: Counts; total: number; mine: number | null }
  | { kind: "offline"; message: string };

const empty: Counts = Array.from({ length: Math.round(CROSSING_KM * 10) + 1 }, (_, tenth) => ({
  km: tenth / 10,
  count: 0,
}));

export function BreakdownGuess() {
  const id = useId();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [km, setKm] = useState(1.6);
  const [company, setCompany] = useState("");
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "warn"; text: string } | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/guess", { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json().catch(() => null);
        if (!alive) return;
        if (!response.ok || !data?.ok) {
          setState({ kind: "offline", message: data?.message ?? "The guesses are resting." });
          return;
        }
        setState({ kind: "ready", counts: data.counts, total: data.total, mine: data.mine ?? null });
        if (typeof data.mine === "number") setKm(data.mine);
      })
      .catch(() => alive && setState({ kind: "offline", message: "The guesses could not load." }));
    return () => {
      alive = false;
    };
  }, []);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    setSending(true);
    setMessage(null);
    try {
      const response = await fetch("/api/guess", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ km, company }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok) {
        setMessage({ tone: "warn", text: data?.message ?? "That did not save." });
      } else {
        setMessage({ tone: "ok", text: data.message ?? "Saved." });
        if (Array.isArray(data.counts)) {
          setState({ kind: "ready", counts: data.counts, total: data.total, mine: data.mine ?? km });
        }
      }
    } catch {
      setMessage({ tone: "warn", text: "No connection. Try again." });
    } finally {
      setSending(false);
    }
  }

  const counts = state.kind === "ready" ? state.counts : empty;
  const total = state.kind === "ready" ? state.total : 0;
  const mine = state.kind === "ready" ? state.mine : null;
  const highest = Math.max(1, ...counts.map((item) => item.count));
  const sorted = [...counts].sort((a, b) => b.count - a.count);
  const favourite = total > 0 ? sorted[0] : null;

  return (
    <div className="grid gap-6 md:grid-cols-[0.9fr_1.1fr]">
      <form onSubmit={send} className="space-y-4 border-2 border-ink bg-white/60 p-5">
        <div>
          <label htmlFor={`${id}-km`} className="block text-sm font-semibold">
            Kevin breaks down at
          </label>
          <p className="mt-1 font-display text-5xl font-semibold tabular-nums">{fmt(km, 1)} km</p>
          <input
            id={`${id}-km`}
            type="range"
            min={0}
            max={CROSSING_KM}
            step={0.1}
            value={km}
            onChange={(event) => setKm(Number(event.target.value))}
            className="mt-3 w-full accent-[#2e5e3e]"
            aria-valuetext={`${fmt(km, 1)} kilometres`}
          />
          <div className="mt-1 flex justify-between text-xs">
            <span>Village A · 0.0</span>
            <span>{CROSSING_KM} · Village B</span>
          </div>
        </div>
        <div className="hidden" aria-hidden="true">
          <label htmlFor={`${id}-company`}>Company</label>
          <input
            id={`${id}-company`}
            tabIndex={-1}
            autoComplete="off"
            value={company}
            onChange={(event) => setCompany(event.target.value)}
          />
        </div>
        <button
          type="submit"
          disabled={sending || state.kind === "offline"}
          className="w-full border-2 border-ink bg-ink px-4 py-3 font-display font-semibold text-cream hover:bg-sun hover:text-ink disabled:opacity-60"
        >
          {sending ? "Saving…" : mine === null ? "Lock in my guess" : "Change my guess"}
        </button>
        {message ? <Note tone={message.tone}>{message.text}</Note> : null}
        {state.kind === "offline" ? <Note tone="warn">{state.message}</Note> : null}
        <p className="text-xs text-ink/70">
          One guess per browser, kept with a random number in a cookie. No email, no account. Reaching the
          other village without a breakdown counts as 3.9.
        </p>
      </form>

      <div className="border-2 border-ink bg-field p-5 text-cream" aria-live="polite">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="font-display text-2xl font-semibold">Everyone&apos;s guesses</p>
          <p className="text-sm">
            {state.kind === "loading" ? "Loading…" : `${total} guess${total === 1 ? "" : "es"}`}
          </p>
        </div>
        <div className="mt-4 flex h-48 items-end gap-px border-b-2 border-cream" role="img" aria-label={
          favourite ? `Most guesses: ${fmt(favourite.km, 1)} km` : "No guesses yet"
        }>
          {counts.map((item) => (
            <div
              key={item.km}
              title={`${fmt(item.km, 1)} km: ${item.count}`}
              className={`flex-1 ${mine !== null && Math.abs(item.km - mine) < 0.01 ? "bg-sun" : "bg-mint"}`}
              style={{ height: `${item.count ? Math.max(4, (item.count / highest) * 100) : 0}%` }}
            />
          ))}
        </div>
        <div className="mt-1 flex justify-between text-xs">
          <span>0 km</span>
          <span>1</span>
          <span>2</span>
          <span>3</span>
          <span>{CROSSING_KM}</span>
        </div>
        <div className="mt-4 grid gap-2 text-sm">
          {favourite ? (
            <p>
              The favourite is <strong>{fmt(favourite.km, 1)} km</strong> with {favourite.count} guess
              {favourite.count === 1 ? "" : "es"}.
            </p>
          ) : (
            <p>No guesses yet. Be the first pessimist.</p>
          )}
          {mine !== null ? (
            <p>
              Yours is the yellow bar: <strong>{fmt(mine, 1)} km</strong>.
            </p>
          ) : null}
          <p>The answer arrives on the day of the crossing, live.</p>
        </div>
      </div>
    </div>
  );
}
