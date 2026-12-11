import { after, NextResponse } from "next/server";
import { readAlertSender } from "@/lib/motion-alert";
import { addBrevoContact, readConfirmToken } from "@/lib/newsletter";
import { originAllowed } from "@/lib/origin";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

function back(request: Request, code: "confirmed" | "expired" | "down" | "rejected") {
  const url = new URL("/", request.url);
  url.searchParams.set("waitlist", code);
  return NextResponse.redirect(url, 303);
}

/**
 * The button on /newsletter/confirm. A click, not the link itself, confirms: mail
 * scanners open links in e-mails, and that must not sign anyone up.
 */
export async function POST(request: Request) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!originAllowed(request.headers.get("origin"), host)) return back(request, "rejected");

  let token = "";
  try {
    token = String((await request.formData()).get("token") ?? "");
  } catch {
    return back(request, "expired");
  }

  const sender = readAlertSender();
  const admin = createAdminClient();
  if (!sender || !admin) {
    console.error("newsletter confirm skipped: Brevo sender or Supabase service role is missing");
    return back(request, "down");
  }

  const email = readConfirmToken(token, Date.now(), sender.apiKey);
  if (!email) return back(request, "expired");

  const { data: updated, error } = await admin
    .from("waitlist")
    .update({ confirmed_at: new Date().toISOString() })
    .eq("email", email)
    .is("confirmed_at", null)
    .select("id");
  if (error) {
    console.error("newsletter confirm failed", error);
    return back(request, "down");
  }
  if (!updated || updated.length === 0) {
    // No unconfirmed row: confirmed before (a second click), or the row is gone. Make
    // sure it exists; a duplicate means it was confirmed already, which is fine.
    const { error: insertError } = await admin
      .from("waitlist")
      .insert({ email, source: "landing", confirmed_at: new Date().toISOString() });
    if (insertError && insertError.code !== "23505") {
      console.error("newsletter confirm insert failed", insertError);
      return back(request, "down");
    }
  }

  after(async () => {
    if (!(await addBrevoContact({ apiKey: sender.apiKey, email }))) {
      console.error("newsletter: Brevo contact not saved; the address is confirmed in Supabase");
    }
  });
  return back(request, "confirmed");
}
