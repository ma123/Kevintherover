import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * /app lands here when Supabase Auth rejects the session but the JWT in the cookies
 * still verifies locally. Clear the local session so /login stops sending the browser
 * back to /app, which used to loop until Auth answered "too many requests".
 */
export async function GET(request: Request) {
  const origin = new URL(request.url).origin;
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) console.error("expired session sign-out failed", error);
  } catch (error) {
    console.error("expired session sign-out failed", error);
  }
  return NextResponse.redirect(new URL("/login?error=session", origin), { status: 303 });
}
