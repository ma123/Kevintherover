import { after, NextResponse } from "next/server";
import { brevoConfigFromEnv, brevoConfigProblems, subscribeNewsletter } from "@/lib/brevo";
import { requestContext, sendWaitlistAlert } from "@/lib/discord";
import { normalizeEmail } from "@/lib/email";
import { originAllowed } from "@/lib/origin";
import { allowWaitlist, allowWaitlistEmail } from "@/lib/rate-limit";
import { newsletterRedirectUrl } from "@/lib/site";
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

  const redirect = newsletterRedirectUrl();
  const brevo = brevoConfigFromEnv(process.env, redirect);
  if (!brevo) {
    console.error(
      `newsletter signup skipped: Brevo is not configured: ${brevoConfigProblems(process.env, redirect).join("; ")}`,
    );
    return respond(request, submission.asJson, 503, "offline");
  }

  const signup = await subscribeNewsletter({ email, config: brevo });
  if (!signup.ok) {
    console.error("brevo newsletter failed", signup.status, signup.code);
    const context = requestContext(request.headers);
    after(() =>
      sendWaitlistAlert({ outcome: "failed", email, detail: `${signup.status} ${signup.code}`, ...context }),
    );
    return respond(request, submission.asJson, 502, "down");
  }

  const admin = createAdminClient();
  if (!admin) {
    console.info("waitlist insert skipped: Supabase service role is not configured");
  } else {
    const { error } = await admin.from("waitlist").insert({ email, source: "landing" });
    if (error && error.code !== "23505") {
      console.error("waitlist insert failed", error);
    }
  }

  // The same answer for a new and a known address: otherwise anyone could check
  // whether a given email is on the list. Discord below still gets the real outcome.
  const code: WaitlistCode = "ok";
  // Sent after the response, so Discord never slows the form. Bots caught by the
  // honeypot or the rate limit never get here.
  const context = requestContext(request.headers);
  after(() => sendWaitlistAlert({ outcome: signup.status, email, ...context }));
  return respond(request, submission.asJson, 200, code);
}
