import { NextResponse } from "next/server";
import { isAnonymousValue } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

function safeNext(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return "/app";
  }
  return value;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = url.origin;
  const authError = url.searchParams.get("error");

  if (authError) {
    console.error(
      "auth callback error",
      authError,
      url.searchParams.get("error_description"),
    );
    return NextResponse.redirect(new URL("/login?error=auth", origin));
  }

  const code = url.searchParams.get("code");
  if (!code) {
    return NextResponse.redirect(new URL("/login?error=auth", origin));
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    console.error("auth code exchange failed", error);
    return NextResponse.redirect(new URL("/login?error=auth", origin));
  }

  const { data } = await supabase.auth.getClaims();
  if (isAnonymousValue(data?.claims?.is_anonymous)) {
    return NextResponse.redirect(new URL("/login?error=robot", origin));
  }

  return NextResponse.redirect(new URL(safeNext(url.searchParams.get("next")), origin));
}
