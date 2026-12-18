"use client";

import { useEffect, useRef, useState } from "react";
import { megabytes, progressText, type LogProgress } from "@/lib/log-transfer";
import type { LogDownload } from "@/lib/rtc/log-download";

const buttonClass =
  "min-h-11 border-2 border-ink bg-cream px-4 text-sm font-semibold hover:bg-sun/40 disabled:cursor-not-allowed disabled:opacity-40";

type Start = (hours: number | null, onProgress: (progress: LogProgress) => void) => LogDownload | null;

/** Fetches the phone's own logs over the call and saves them as a zip. */
export function RobotLogs({ name, live, onDownload }: { name: string; live: boolean; onDownload: Start }) {
  const [progress, setProgress] = useState<LogProgress | null>(null);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const running = useRef<LogDownload | null>(null);
  /** Screen readers hear the steps, not every percent. */
  const [spoken, setSpoken] = useState("");

  // Closing the settings ends the download.
  useEffect(() => () => running.current?.cancel("Cancelled."), []);

  async function start(hours: number | null) {
    if (running.current) return;
    setResult(null);
    let shown = "";
    const download = onDownload(hours, (next) => {
      const key = `${next.step}:${next.step === "packing" ? 0 : Math.floor((next.received / Math.max(1, next.size)) * 100)}`;
      if (key === shown) return;
      shown = key;
      setProgress(next);
      setSpoken(next.step === "packing" ? "Packing" : next.step === "paused" ? "Waiting while Kevin drives" : "Downloading");
    });
    if (!download) {
      setResult({ ok: false, text: `${name} isn't live. Wake it and try again.` });
      return;
    }
    running.current = download;
    setProgress({ step: "packing" });
    try {
      const file = await download.file;
      const url = URL.createObjectURL(new Blob(file.bytes, { type: "application/zip" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = file.name;
      document.body.append(link);
      link.click();
      link.remove();
      // Safari reads the file after the click returns.
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setResult({ ok: true, text: `Saved ${file.name} (${megabytes(file.size)}).` });
    } catch (error) {
      setResult({ ok: false, text: error instanceof Error ? error.message : "The download stopped. Try again." });
    } finally {
      running.current = null;
      setProgress(null);
      setSpoken("");
    }
  }

  return (
    <section className="mt-4" aria-labelledby="logs-title">
      <h3 id="logs-title" className="text-sm font-semibold">
        Phone logs
      </h3>
      <p className="mt-1 max-w-prose text-sm">
        What the app wrote down: stops, errors, and crashes, and while driving the position, tilt, and wheels 10 times a
        second. The zip shows where {name} drove, so mind who you send it to.
      </p>
      {progress ? (
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <span className="text-sm tabular-nums">{progressText(progress)}</span>
          <span className="sr-only" role="status">
            {spoken}
          </span>
          <button type="button" className={buttonClass} onClick={() => running.current?.cancel("Cancelled.")}>
            Cancel
          </button>
        </div>
      ) : (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button type="button" className={buttonClass} disabled={!live} onClick={() => void start(24)}>
            Download last 24 hours
          </button>
          <button type="button" className={buttonClass} disabled={!live} onClick={() => void start(null)}>
            Download everything
          </button>
          {live ? null : <span className="text-sm">Only while {name} is live.</span>}
        </div>
      )}
      {result ? (
        <p className="mt-2 text-sm" role={result.ok ? "status" : "alert"}>
          {result.text}
        </p>
      ) : null}
    </section>
  );
}
