import { timingSafeEqual } from "node:crypto";
import type { MotionEmail } from "./motion-alert.ts";

/** No heartbeat for this long and the camera counts as offline (it beats once a minute). */
export const OFFLINE_SECONDS = 5 * 60;
/** Off the charger this long before an e-mail: plugging in again or a loose cable is not news. */
export const UNPLUGGED_SECONDS = 2 * 60;

export type HealthKind = "offline" | "online" | "unplugged";

export function isHealthKind(kind: string): kind is HealthKind {
  return kind === "offline" || kind === "online" || kind === "unplugged";
}

/** The shared secret the scheduled job sends; null when unset or too short to trust. */
export function readHealthSecret(env: Record<string, string | undefined> = process.env): string | null {
  const secret = env.CAMERA_HEALTH_SECRET?.trim() ?? "";
  return secret.length >= 24 ? secret : null;
}

/** "Bearer <secret>", compared in constant time. */
export function isAuthorized(header: string | null, secret: string): boolean {
  const given = header?.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function plainName(name: string): string {
  const flat = name.replace(/[\r\n\t]+/g, " ").trim();
  return (flat || "Your camera").slice(0, 64);
}

/** The e-mail for one health change of one camera. */
export function healthEmail(options: {
  kind: HealthKind;
  cameraName: string;
  battery: number | null;
  appUrl: string;
}): MotionEmail {
  const name = plainName(options.cameraName);
  const battery = options.battery === null ? null : Math.round(options.battery);
  let subject: string;
  let line: string;
  if (options.kind === "offline") {
    subject = `${name} is offline`;
    line = `${name} has not been heard from for more than ${OFFLINE_SECONDS / 60} minutes. It may be off, out of battery, or without internet${
      battery === null ? "" : ` (battery was ${battery}% last time)`
    }.`;
  } else if (options.kind === "online") {
    subject = `${name} is back online`;
    line = `${name} is back and watching again.`;
  } else {
    subject = `${name} is not charging`;
    line = `${name} is off the charger and running on its battery${battery === null ? "" : ` (${battery}%)`}. Plug it in to keep it watching.`;
  }
  const footer = "You get these because health alerts are on for this camera. Turn them off in the Motion panel in mission control.";
  const text = [line, "", `Mission control: ${options.appUrl}`, "", footer].join("\n");
  const html = `<!doctype html><html><body style="font-family:Arial,sans-serif;color:#141414;line-height:1.5">
<p>${escapeHtml(line)}</p>
<p><a href="${escapeHtml(options.appUrl)}" style="display:inline-block;background:#141414;color:#F4EFE4;padding:10px 16px;text-decoration:none">Open mission control</a></p>
<p style="color:#555;font-size:13px">${escapeHtml(footer)}</p>
</body></html>`;
  return { subject, html, text };
}

