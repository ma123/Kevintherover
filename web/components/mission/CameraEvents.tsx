"use client";

import { useEffect, useState } from "react";
import { countSince, EVENT_COLUMNS, scoreLabel, type CameraEvent } from "@/lib/camera-events";
import { formatWhen } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";

/** New events show up within this long. The phone already waits 30 s between events. */
const POLL_MS = 15_000;
const SHOWN = 20;

/** Motion seen by one camera, newest first. Keyed by robot, so a switch starts empty. */
export function CameraEvents({ robotId, name }: { robotId: string; name: string }) {
  const [events, setEvents] = useState<CameraEvent[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;
    async function load() {
      const { data, error } = await supabase
        .from("camera_events")
        .select(EVENT_COLUMNS)
        .eq("robot_id", robotId)
        .order("at", { ascending: false })
        .limit(100);
      if (cancelled) return;
      if (error) {
        console.error("camera events failed", error);
        setFailed(true);
        return;
      }
      setFailed(false);
      setEvents(data ?? []);
      setNow(Date.now());
    }
    void load();
    const timer = window.setInterval(() => void load(), POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [robotId]);

  const today = events ? countSince(events, now) : 0;

  return (
    <section className="border-2 border-ink bg-cream" aria-labelledby="events-title">
      <div className="flex items-center justify-between gap-2 border-b-2 border-ink px-3 py-2">
        <h2 id="events-title" className="font-display text-lg font-semibold">
          Motion
        </h2>
        <span className="truncate text-xs">{name}</span>
      </div>
      <div className="p-3 text-sm">
        {failed ? (
          <p role="alert">I couldn&apos;t load the motion events. I&apos;ll try again.</p>
        ) : events === null ? (
          <p>Loading…</p>
        ) : events.length === 0 ? (
          <p>Nothing has moved yet. The phone watches whenever nobody is on a call.</p>
        ) : (
          <>
            <p className="mb-2">
              <strong>{today}</strong> in the last 24 hours
            </p>
            <ol className="divide-y divide-ink/20" aria-label={`Motion seen by ${name}, newest first`}>
              {events.slice(0, SHOWN).map((event) => (
                <li key={event.id} className="flex items-baseline justify-between gap-3 py-1.5">
                  <span className="tabular-nums">{formatWhen(event.at)}</span>
                  <span className="text-xs text-ink/75">{scoreLabel(event.score)}</span>
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
    </section>
  );
}
