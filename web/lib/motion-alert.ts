/** E-mail alerts when a camera sees motion, sent through Brevo's transactional API. */

const SEND_URL = "https://api.brevo.com/v3/smtp/email";

/** At most one e-mail per camera this often; a person walking around is one alert. */
export const ALERT_GAP_SECONDS = 10 * 60;

/** Events older than this are not alerted: they came in late, after the phone was offline. */
export const ALERT_FRESH_MS = 3 * 60_000;

export type AlertSender = { apiKey: string; email: string; name: string };

export type MotionEmail = { subject: string; html: string; text: string };

/** Brevo key and a sender address verified in Brevo; null when alerts cannot be sent. */
export function readAlertSender(
  env: { BREVO_API_KEY?: string | undefined; BREVO_SENDER_EMAIL?: string | undefined; [name: string]: string | undefined } = process.env,
): AlertSender | null {
  const apiKey = env.BREVO_API_KEY?.trim() ?? "";
  const email = env.BREVO_SENDER_EMAIL?.trim() ?? "";
  if (apiKey.length < 8 || !/^[\x21-\x7E]+$/.test(apiKey)) return null;
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email)) return null;
  return { apiKey, email, name: "Kevin the Rover" };
}

/** Whether an event at [at] is recent enough at [nowMs] to e-mail about. */
export function isFresh(at: string, nowMs: number): boolean {
  const ms = Date.parse(at);
  return Number.isFinite(ms) && ms <= nowMs + 60_000 && nowMs - ms <= ALERT_FRESH_MS;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** Robot names are the owner's own text: keep them to one plain line in a subject. */
function plainName(name: string): string {
  const flat = name.replace(/[\r\n\t]+/g, " ").trim();
  return (flat || "Your camera").slice(0, 64);
}

export function motionEmail(options: { cameraName: string; score: number; appUrl: string }): MotionEmail {
  const name = plainName(options.cameraName);
  const pct = Math.max(1, Math.round(Math.min(Math.max(options.score, 0), 1) * 100));
  const minutes = ALERT_GAP_SECONDS / 60;
  const subject = `Motion on ${name}`;
  const text = [
    `${name} saw motion a moment ago (${pct}% of the picture moved).`,
    "",
    `Watch it live in mission control: ${options.appUrl}`,
    "",
    `You get at most one of these every ${minutes} minutes per camera. Turn them off in the Motion panel in mission control.`,
  ].join("\n");
  const html = `<!doctype html><html><body style="font-family:Arial,sans-serif;color:#141414;line-height:1.5">
<p><strong>${escapeHtml(name)}</strong> saw motion a moment ago (${pct}% of the picture moved).</p>
<p><a href="${escapeHtml(options.appUrl)}" style="display:inline-block;background:#141414;color:#F4EFE4;padding:10px 16px;text-decoration:none">Open mission control</a></p>
<p style="color:#555;font-size:13px">You get at most one of these every ${minutes} minutes per camera. Turn them off in the Motion panel in mission control.</p>
</body></html>`;
  return { subject, html, text };
}

/** "Your camera was covered" / "moved": sent through the health switch, not the motion one. */
export function tamperEmail(options: { cameraName: string; kind: "covered" | "moved"; appUrl: string }): MotionEmail {
  const name = plainName(options.cameraName);
  const minutes = ALERT_GAP_SECONDS / 60;
  const what =
    options.kind === "covered"
      ? "went dark and flat, as if the lens were covered. It can also be a room gone fully dark"
      : "was turned or tilted away from where it was set up";
  const subject = options.kind === "covered" ? `${name} was covered` : `${name} was moved`;
  const text = [
    `The picture from ${name} ${what}.`,
    "",
    `Check on it in mission control: ${options.appUrl}`,
    "",
    `You get at most one of these every ${minutes} minutes per camera. Turn them off in the Motion panel in mission control.`,
  ].join("\n");
  const html = `<!doctype html><html><body style="font-family:Arial,sans-serif;color:#141414;line-height:1.5">
<p>The picture from <strong>${escapeHtml(name)}</strong> ${what}.</p>
<p><a href="${escapeHtml(options.appUrl)}" style="display:inline-block;background:#141414;color:#F4EFE4;padding:10px 16px;text-decoration:none">Open mission control</a></p>
<p style="color:#555;font-size:13px">You get at most one of these every ${minutes} minutes per camera. Turn them off in the Motion panel in mission control.</p>
</body></html>`;
  return { subject, html, text };
}

export async function sendMotionEmail(options: {
  sender: AlertSender;
  to: string;
  email: MotionEmail;
  /** Brevo tag, for telling the kinds of e-mail apart in its logs. */
  tag?: string;
  fetchImpl?: typeof fetch;
}): Promise<{ ok: true } | { ok: false; status: number }> {
  const fetchImpl = options.fetchImpl ?? fetch;
  try {
    const response = await fetchImpl(SEND_URL, {
      method: "POST",
      headers: {
        "api-key": options.sender.apiKey,
        accept: "application/json",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        sender: { email: options.sender.email, name: options.sender.name },
        to: [{ email: options.to }],
        subject: options.email.subject,
        htmlContent: options.email.html,
        textContent: options.email.text,
        tags: [options.tag ?? "motion-alert"],
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    return response.ok ? { ok: true } : { ok: false, status: response.status };
  } catch {
    return { ok: false, status: 502 };
  }
}
