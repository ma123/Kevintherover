import { after, NextResponse } from "next/server";
import { requestContext, sendLoginAlert, type LoginMethod } from "@/lib/discord";
import { normalizeEmail } from "@/lib/email";
import { originAllowed } from "@/lib/origin";
import { createRateLimiter } from "@/lib/rate-limit";

export const runtime = "nodejs";

/** Keeps a script from flooding the Discord channel. 10 alerts per IP per 10 minutes. */
const allowAlert = createRateLimiter(10, 10 * 60 * 1000);

/**
 * The login form calls this just before it starts a magic link or Google sign-in,
 * so every attempt reaches Discord, even one that never finishes.
 */
export async function POST(request: Request) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!originAllowed(request.headers.get("origin"), host)) {
    return new NextResponse(null, { status: 403 });
  }

  let body: unknown = null;
  try {
    body = await request.json();
  } catch {
    body = null;
  }
  const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const method: LoginMethod | null =
    record.method === "email" || record.method === "google" ? record.method : null;
  if (!method) return new NextResponse(null, { status: 400 });

  const context = requestContext(request.headers);
  if (!allowAlert(context.ip ?? "unknown")) return new NextResponse(null, { status: 204 });

  const email =
    method === "email" && typeof record.email === "string"
      ? (normalizeEmail(record.email) ?? record.email.slice(0, 254))
      : null;

  after(() => sendLoginAlert({ stage: "attempt", method, email, ...context }));
  return new NextResponse(null, { status: 204 });
}
