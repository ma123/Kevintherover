import { after, NextResponse } from "next/server";
import { isAnonymousValue } from "@/lib/auth";
import { requestContext, sendLoginAlert, type LoginAlert } from "@/lib/discord";
import { createRateLimiter } from "@/lib/rate-limit";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";

/**
 * Anyone can open /auth/callback?error=x. Without a cap, a script could flood the
 * Discord channel and push the webhook into Discord's rate limit, which would then
 * drop the real alerts. 10 failure alerts per IP per 10 minutes.
 */
const allowFailureAlert = createRateLimiter(10, 10 * 60 * 1000);

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = url.origin;
  const authError = url.searchParams.get("error");
  const context = requestContext(request.headers);
  const alert = (fields: Omit<LoginAlert, "ip" | "place" | "userAgent">) => {
    if (fields.stage === "failure" && !allowFailureAlert(context.ip ?? "unknown")) return;
    after(() => sendLoginAlert({ ...fields, ...context }));
  };

  if (authError) {
    console.error(
      "auth callback error",
      authError,
      url.searchParams.get("error_description"),
    );
    alert({ stage: "failure", method: "unknown", detail: url.searchParams.get("error_description") ?? authError });
    return NextResponse.redirect(new URL("/login?error=auth", origin));
  }

  const code = url.searchParams.get("code");
  if (!code) {
    alert({ stage: "failure", method: "unknown", detail: "callback without a code" });
    return NextResponse.redirect(new URL("/login?error=auth", origin));
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    console.error("auth code exchange failed", error);
    alert({ stage: "failure", method: "unknown", detail: error.message });
    return NextResponse.redirect(new URL("/login?error=auth", origin));
  }

  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const provider = (claims?.app_metadata as { provider?: unknown } | undefined)?.provider;
  alert({
    stage: "success",
    method: provider === "google" ? "google" : provider === "email" ? "email" : "unknown",
    email: typeof claims?.email === "string" ? claims.email : null,
  });
  if (isAnonymousValue(data?.claims?.is_anonymous)) {
    return NextResponse.redirect(new URL("/login?error=robot", origin));
  }

  return NextResponse.redirect(new URL(safeNext(url.searchParams.get("next")), origin));
}
