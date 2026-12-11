import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { MotionEmail } from "./motion-alert.ts";

/**
 * The newsletter's own double opt-in: the site sends the confirmation e-mail itself
 * (Brevo's transactional API, template in code), with a signed link. No Brevo list or
 * template ids, and no token table: the link carries the address and its expiry, signed
 * with a key derived from BREVO_API_KEY (a new API key ends old links).
 */

/** A confirmation link works this long. */
export const CONFIRM_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const CONTACTS_URL = "https://api.brevo.com/v3/contacts";

function signingKey(apiKey: string): Buffer {
  return createHash("sha256").update(`kevintherover newsletter confirm v1\n${apiKey}`).digest();
}

function sign(payload: string, apiKey: string): string {
  return createHmac("sha256", signingKey(apiKey)).update(payload).digest("base64url");
}

/** "<address, base64url>.<expiry ms>.<signature>" */
export function confirmToken(email: string, nowMs: number, apiKey: string): string {
  const payload = `${Buffer.from(email, "utf8").toString("base64url")}.${nowMs + CONFIRM_TTL_MS}`;
  return `${payload}.${sign(payload, apiKey)}`;
}

/** The address in a valid, unexpired token; null for anything else. */
export function readConfirmToken(token: string, nowMs: number, apiKey: string): string | null {
  if (token.length > 1024) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [address, expiry, signature] = parts as [string, string, string];
  if (!/^\d{1,16}$/.test(expiry)) return null;
  const expected = Buffer.from(sign(`${address}.${expiry}`, apiKey));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  if (Number(expiry) < nowMs) return null;
  const email = Buffer.from(address, "base64url").toString("utf8");
  return email.includes("@") ? email : null;
}

export function confirmEmail(confirmUrl: string): MotionEmail {
  const subject = "Confirm Kevin's mission notes";
  const lines = [
    "Hi, Kevin the Rover here.",
    "Someone, probably you, asked for mission news at kevintherover.com. Open the link to confirm, and I'll write when the crossing date is real. A few e-mails a year, no more.",
    "If it wasn't you, ignore this note. Nothing happens without the click.",
  ];
  const text = [lines[0], "", lines[1], "", `Confirm: ${confirmUrl}`, "", lines[2], "", "The link works for 7 days."].join("\n");
  const href = confirmUrl.replaceAll("&", "&amp;").replaceAll('"', "&quot;");
  const html = `<!doctype html><html><body style="margin:0;background:#F4EFE4;font-family:Arial,sans-serif;color:#141414;line-height:1.5">
<div style="max-width:520px;margin:0 auto;padding:32px 24px">
<p style="font-size:20px;font-weight:bold;margin:0 0 16px">${lines[0]}</p>
<p style="margin:0 0 24px">${lines[1]}</p>
<p style="margin:0 0 24px"><a href="${href}" style="display:inline-block;background:#141414;color:#F4EFE4;padding:12px 20px;text-decoration:none;font-weight:bold">Confirm the mission notes</a></p>
<p style="color:#555;font-size:13px;margin:0">${lines[2]} The link works for 7 days.</p>
</div></body></html>`;
  return { subject, html, text };
}

/**
 * Keeps a confirmed address as a Brevo contact (no list), so later mission e-mails can
 * go to it. Best effort: the address is confirmed in our own table either way.
 */
export async function addBrevoContact(options: {
  apiKey: string;
  email: string;
  fetchImpl?: typeof fetch;
}): Promise<boolean> {
  const fetchImpl = options.fetchImpl ?? fetch;
  try {
    const response = await fetchImpl(CONTACTS_URL, {
      method: "POST",
      headers: { "api-key": options.apiKey, accept: "application/json", "content-type": "application/json" },
      body: JSON.stringify({ email: options.email, updateEnabled: true }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    return response.ok;
  } catch {
    return false;
  }
}
