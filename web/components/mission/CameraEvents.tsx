"use client";

import { useEffect, useState } from "react";
import { setHealthAlerts, setMotionAlerts } from "@/app/app/actions";
import {
  CLIP_BUCKET,
  clipPath,
  clipState,
  countSince,
  EVENT_COLUMNS,
  eventLabel,
  isTamper,
  type CameraEvent,
} from "@/lib/camera-events";
import { formatWhen } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";

/** New events show up within this long. The phone already waits 30 s between events. */
const POLL_MS = 15_000;
const SHOWN = 20;
/** A signed clip link works this long; plenty to watch 10 s, short if it leaks. */
const CLIP_LINK_S = 600;

type Playing = { id: number; at: string; url: string };

/** The camera's e-mail switches: motion, and its health (covered, moved). */
type Alerts = { motion: boolean; health: boolean };

const ALERT_SWITCHES = [
  { key: "motion", label: "E-mail me when something moves" },
  { key: "health", label: "E-mail me if the camera goes offline, is unplugged, covered, or moved" },
] as const;

/** Motion seen by one camera, newest first. Keyed by robot, so a switch starts empty. */
export function CameraEvents({ robotId, name }: { robotId: string; name: string }) {
  const [events, setEvents] = useState<CameraEvent[] | null>(null);
  // File names of the clips in storage for this robot.
  const [uploaded, setUploaded] = useState<ReadonlySet<string>>(() => new Set());
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [playing, setPlaying] = useState<Playing | null>(null);
  const [opening, setOpening] = useState<number | null>(null);
  const [playFailed, setPlayFailed] = useState(false);
  // null until loaded; the switches are hidden until then.
  const [alerts, setAlerts] = useState<Alerts | null>(null);
  const [alertsBusy, setAlertsBusy] = useState(false);
  const [alertsNote, setAlertsNote] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;
    async function load() {
      const [{ data, error }, clips] = await Promise.all([
        supabase
          .from("camera_events")
          .select(EVENT_COLUMNS)
          .eq("robot_id", robotId)
          .order("at", { ascending: false })
          .limit(100),
        supabase.storage
          .from(CLIP_BUCKET)
          .list(robotId, { limit: 200, sortBy: { column: "created_at", order: "desc" } }),
      ]);
      if (cancelled) return;
      if (error) {
        console.error("camera events failed", error);
        setFailed(true);
        return;
      }
      // Without the clip list the events still show, just without play buttons.
      if (clips.error) console.error("camera clips failed", clips.error);
      else setUploaded(new Set(clips.data.map((file) => file.name)));
      setFailed(false);
      setEvents(data ?? []);
      setNow(Date.now());
    }
    async function loadAlerts() {
      const { data, error } = await supabase
        .from("robots")
        .select("motion_alerts, health_alerts")
        .eq("id", robotId)
        .maybeSingle();
      if (cancelled) return;
      if (error) console.error("camera alerts failed", error);
      else if (data) setAlerts({ motion: data.motion_alerts, health: data.health_alerts });
    }
    void load();
    void loadAlerts();
    const timer = window.setInterval(() => void load(), POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [robotId]);

  async function play(event: CameraEvent) {
    if (!event.clip_id) return;
    setOpening(event.id);
    setPlayFailed(false);
    const { data, error } = await createClient()
      .storage.from(CLIP_BUCKET)
      .createSignedUrl(clipPath(robotId, event.clip_id), CLIP_LINK_S);
    setOpening(null);
    if (error || !data) {
      console.error("camera clip link failed", error);
      setPlayFailed(true);
      return;
    }
    setPlaying({ id: event.id, at: event.at, url: data.signedUrl });
  }

  async function toggleAlerts(key: keyof Alerts, on: boolean) {
    setAlertsBusy(true);
    setAlertsNote(null);
    const result = key === "motion" ? await setMotionAlerts(robotId, on) : await setHealthAlerts(robotId, on);
    setAlertsBusy(false);
    if (result?.ok) setAlerts((current) => (current ? { ...current, [key]: on } : current));
    else setAlertsNote(result?.message ?? "I couldn't change the alerts. Try again.");
  }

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
        {alerts !== null ? (
          <div className="mb-3 border-b border-ink/20 pb-3">
            {ALERT_SWITCHES.map(({ key, label }) => (
              <label key={key} className="flex min-h-9 cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={alerts[key]}
                  disabled={alertsBusy}
                  onChange={(event) => void toggleAlerts(key, event.target.checked)}
                  className="size-4 accent-ink"
                />
                <span>{label}</span>
              </label>
            ))}
            <p className="text-xs text-ink/75">At most one e-mail of each every 10 minutes for this camera.</p>
            {alertsNote ? (
              <p role="alert" className="mt-1 text-xs">
                {alertsNote}
              </p>
            ) : null}
          </div>
        ) : null}
        {failed ? (
          <p role="alert">I couldn&apos;t load the motion events. I&apos;ll try again.</p>
        ) : events === null ? (
          <p>Loading…</p>
        ) : events.length === 0 ? (
          <p>Nothing has moved yet. The phone watches all the time, also while you watch it live.</p>
        ) : (
          <>
            {playing ? (
              <figure className="mb-3 border-2 border-ink">
                <video
                  key={playing.url}
                  src={playing.url}
                  controls
                  autoPlay
                  muted
                  playsInline
                  className="block aspect-[4/3] w-full bg-ink"
                  onError={() => setPlayFailed(true)}
                />
                <figcaption className="flex items-center justify-between gap-2 px-2 py-1 text-xs">
                  <span>Motion at {formatWhen(playing.at)}</span>
                  <button
                    type="button"
                    onClick={() => setPlaying(null)}
                    className="min-h-9 border-2 border-ink bg-white/60 px-2.5 font-semibold hover:bg-sun/40"
                  >
                    Close
                  </button>
                </figcaption>
              </figure>
            ) : null}
            {playFailed ? (
              <p role="alert" className="mb-2">
                That clip didn&apos;t open. It may have been deleted after a week.
              </p>
            ) : null}
            <p className="mb-2">
              <strong>{today}</strong> in the last 24 hours
            </p>
            <ol className="divide-y divide-ink/20" aria-label={`Motion seen by ${name}, newest first`}>
              {events.slice(0, SHOWN).map((event) => {
                const clip = clipState(event, uploaded, now);
                const when = formatWhen(event.at);
                return (
                  <li key={event.id} className="flex items-center justify-between gap-3 py-1.5">
                    <span className="tabular-nums">{when}</span>
                    <span className="flex items-center gap-2">
                      <span
                        className={
                          isTamper(event)
                            ? "border-2 border-ink bg-rust px-1.5 text-xs font-semibold text-ink"
                            : "text-xs text-ink/75"
                        }
                      >
                        {eventLabel(event)}
                      </span>
                      {clip === "ready" ? (
                        <button
                          type="button"
                          onClick={() => void play(event)}
                          disabled={opening === event.id}
                          aria-label={`Play the clip from ${when}`}
                          aria-pressed={playing?.id === event.id}
                          className="min-h-9 border-2 border-ink bg-white/60 px-2.5 text-xs font-semibold hover:bg-sun/40 disabled:opacity-50"
                        >
                          {opening === event.id ? "Opening…" : "Play"}
                        </button>
                      ) : clip === "coming" ? (
                        <span className="text-xs text-ink/75">clip on its way</span>
                      ) : null}
                    </span>
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </div>
    </section>
  );
}
