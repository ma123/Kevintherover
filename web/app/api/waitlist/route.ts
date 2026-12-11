import { after, NextResponse } from "next/server";
import { requestContext, sendWaitlistAlert } from "@/lib/discord";
import { normalizeEmail } from "@/lib/email";
import { readAlertSender, sendMotionEmail } from "@/lib/motion-alert";
import { confirmEmail, confirmToken } from "@/lib/newsletter";
import { originAllowed } from "@/lib/origin";
import { allowWaitlist, allowWaitlistEmail } from "@/lib/rate-limit";
import { absoluteUrl } from "@/lib/site";
import { createAdminClient } from "@/lib/supabase/admin";
import { waitlistMessages, type WaitlistCode } from "@/lib/waitlist";

export const runtime = "nodejs";

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip") ?? "unknown";
}

function respond(request: Request, asJson: boolean, status: number, code: WaitlistCode) {
  const message = waitlistMessages[code];
  if (asJson) {
    return NextResponse.json({ ok: status < 400, message }, { status });
  }
  const url = new URL("/", request.url);
  url.searchParams.set("waitlist", code);
  return NextResponse.redirect(url, 303);
}

async function readSubmission(request: Request): Promise<{
  email: string;
  company: string;
  asJson: boolean;
}> {
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    let body: unknown = null;
    try {
      body = await request.json();
    } catch {
      body = null;
    }
    const record =
      body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    return {
      email: typeof record.email === "string" ? record.email : "",
      company: typeof record.company === "string" ? record.company : "",
      asJson: true,
    };
  }

  const form = await request.formData();
  return {
    email: String(form.get("email") ?? ""),
    company: String(form.get("company") ?? ""),
    asJson: false,
  };
}

export async function POST(request: Request) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  let submission: { email: string; company: string; asJson: boolean };
  try {
    submission = await readSubmission(request);
  } catch (error) {
    console.error("waitlist body failed", error);
    return respond(request, false, 400, "invalid");
  }

  if (!originAllowed(request.headers.get("origin"), host)) {
    return respond(request, submission.asJson, 403, "rejected");
  }

  if (!allowWaitlist(clientIp(request))) {
    return respond(request, submission.asJson, 429, "slow");
  }

  if (submission.company.trim()) {
    console.info("waitlist honeypot tripped");
    return respond(request, submission.asJson, 200, "ok");
  }

  const email = normalizeEmail(submission.email);
  if (!email) {
    return respond(request, submission.asJson, 400, "invalid");
  }

  if (!allowWaitlistEmail(email.toLowerCase())) {
    return respond(request, submission.asJson, 429, "slow");
  }

  // The site sends its own confirmation e-mail: Brevo's key and a verified sender only.
  const sender = readAlertSender();
  const admin = createAdminClient();
  if (!sender || !admin) {
    console.error(
      `newsletter signup skipped: ${[
        !sender && "BREVO_API_KEY or BREVO_SENDER_EMAIL is missing",
        !admin && "the Supabase service role is missing",
      ]
        .filter(Boolean)
        .join("; ")}`,
    );
    return respond(request, submission.asJson, 503, "offline");
  }

  const { data: known, error: lookupError } = await admin
    .from("waitlist")
    .select("confirmed_at")
    .eq("email", email)
    .maybeSingle();
  if (lookupError) {
    console.error("waitlist lookup failed", lookupError);
    return respond(request, submission.asJson, 502, "down");
  }

  const context = requestContext(request.headers);
  // Confirmed already: no second e-mail, but the same answer as for a new address.
  if (known?.confirmed_at) {
    after(() => sendWaitlistAlert({ outcome: "already", email, ...context }));
    return respond(request, submission.asJson, 200, "ok");
  }
  if (!known) {
    const { error } = await admin.from("waitlist").insert({ email, source: "landing" });
    if (error && error.code !== "23505") {
      console.error("waitlist insert failed", error);
      return respond(request, submission.asJson, 502, "down");
    }
  }

  const link = absoluteUrl(`/newsletter/confirm?token=${encodeURIComponent(confirmToken(email, Date.now(), sender.apiKey))}`);
  const sent = await sendMotionEmail({ sender, to: email, email: confirmEmail(link), tag: "newsletter-confirm" });
  if (!sent.ok) {
    console.error("newsletter confirmation e-mail failed", sent.status);
    after(() => sendWaitlistAlert({ outcome: "failed", email, detail: `Brevo ${sent.status}`, ...context }));
    return respond(request, submission.asJson, 502, "down");
  }

  // The same answer for a new and a known address: otherwise anyone could check
  // whether a given email is on the list. Discord below still gets the real outcome.
  const code: WaitlistCode = "ok";
  // Sent after the response, so Discord never slows the form. Bots caught by the
  // honeypot or the rate limit never get here.
  after(() => sendWaitlistAlert({ outcome: known ? "already" : "created", email, ...context }));
  return respond(request, submission.asJson, 200, code);
}
