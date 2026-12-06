/**
 * Discord alerts for sign-in attempts. The webhook URL is a secret: it lives in
 * DISCORD_WEBHOOK_URL on the server only, never in the browser bundle.
 */

export type LoginMethod = "email" | "google";
export type LoginStage = "attempt" | "success" | "failure";

export type LoginAlert = {
  stage: LoginStage;
  method: LoginMethod | "unknown";
  email?: string | null;
  ip?: string | null;
  place?: string | null;
  userAgent?: string | null;
  detail?: string | null;
};

/**
 * The name Discord shows above each alert. Without it Discord falls back to the
 * name the webhook was given in the channel settings (it showed "Evauta").
 */
export const DISCORD_SENDER = "Kevintherover";

const DISCORD_HOSTS =new Set(["discord.com", "discordapp.com", "ptb.discord.com", "canary.discord.com"]);

/** Accepts only a real Discord webhook URL, so a typo can't post sign-in data elsewhere. */
export function discordWebhookUrl(value: string | undefined): string | null {
  const raw = value?.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || !DISCORD_HOSTS.has(url.hostname)) return null;
    if (!url.pathname.startsWith("/api/webhooks/")) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** Plain text in inline code: no markdown, no links, no way to close the code span. */
function code(value: string | null | undefined, max = 120): string {
  const clean = (value ?? "")
    .replace(/[\u0000-\u001f\u007f`]/g, " ")
    .trim()
    .slice(0, max);
  return clean ? `\`${clean}\`` : "—";
}

const stageLine: Record<LoginStage, string> = {
  attempt: "🔑 Sign-in attempt",
  success: "✅ Signed in",
  failure: "⚠️ Sign-in failed",
};

const methodLabel: Record<LoginAlert["method"], string> = {
  email: "magic link",
  google: "Google",
  unknown: "unknown method",
};

export function loginAlertMessage(alert: LoginAlert): string {
  const lines = [
    `**${stageLine[alert.stage]}** · ${methodLabel[alert.method]}`,
    `Email: ${code(alert.email, 254)}`,
    `IP: ${code(alert.ip, 64)}${alert.place ? ` · ${code(alert.place, 80)}` : ""}`,
    `Browser: ${code(alert.userAgent, 160)}`,
  ];
  if (alert.detail) lines.push(`Detail: ${code(alert.detail, 160)}`);
  return lines.join("\n");
}

export function discordPayload(content: string) {
  return {
    username: DISCORD_SENDER,
    // Discord rejects a message over 2000 characters with a 400.
    content: content.slice(0, 2000),
    // An email like "@everyone" must not ping the whole server.
    allowed_mentions: { parse: [] },
  };
}

/** Never throws and gives up after 3 s: an alert must not break or slow the request. */
async function postToDiscord(content: string, webhook: string | null): Promise<void> {
  if (!webhook) return;
  try {
    const response = await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(discordPayload(content)),
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) console.error("discord alert failed", response.status);
  } catch (error) {
    console.error("discord alert failed", error);
  }
}

export async function sendLoginAlert(
  alert: LoginAlert,
  webhook = discordWebhookUrl(process.env.DISCORD_WEBHOOK_URL),
): Promise<void> {
  await postToDiscord(loginAlertMessage(alert), webhook);
}

/**
 * created: new address, Brevo sent the confirmation email.
 * already: the address was on the list. failed: Brevo refused or was down.
 */
export type WaitlistOutcome = "created" | "already" | "failed";

export type WaitlistAlert = {
  outcome: WaitlistOutcome;
  email: string;
  ip?: string | null;
  place?: string | null;
  userAgent?: string | null;
  detail?: string | null;
};

const outcomeLine: Record<WaitlistOutcome, string> = {
  created: "📬 New subscriber · confirmation email sent",
  already: "🔁 Subscribe again · already on the list",
  failed: "⚠️ Subscribe failed · Brevo didn't take it",
};

export function waitlistAlertMessage(alert: WaitlistAlert): string {
  const lines = [
    `**${outcomeLine[alert.outcome]}**`,
    `Email: ${code(alert.email, 254)}`,
    `IP: ${code(alert.ip, 64)}${alert.place ? ` · ${code(alert.place, 80)}` : ""}`,
    `Browser: ${code(alert.userAgent, 160)}`,
  ];
  if (alert.detail) lines.push(`Detail: ${code(alert.detail, 160)}`);
  return lines.join("\n");
}

export async function sendWaitlistAlert(
  alert: WaitlistAlert,
  webhook = discordWebhookUrl(process.env.DISCORD_WEBHOOK_URL),
): Promise<void> {
  await postToDiscord(waitlistAlertMessage(alert), webhook);
}

/** Who is knocking, from the request headers Vercel sets. */
export function requestContext(headers: Headers): Pick<LoginAlert, "ip" | "place" | "userAgent"> {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = headers.get("x-real-ip") ?? forwarded ?? null;
  const decode = (value: string | null) => {
    if (!value) return null;
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  };
  const place = [decode(headers.get("x-vercel-ip-city")), headers.get("x-vercel-ip-country")]
    .filter(Boolean)
    .join(", ");
  return { ip, place: place || null, userAgent: headers.get("user-agent") };
}
