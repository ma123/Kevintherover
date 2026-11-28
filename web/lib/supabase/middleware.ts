import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isAnonymousValue } from "@/lib/auth";
import { publicSupabaseEnv } from "@/lib/env";

function isAppPath(pathname: string): boolean {
  return pathname === "/app" || pathname.startsWith("/app/");
}

function withSessionCookies(target: NextResponse, source: NextResponse) {
  // Copy the serialized Set-Cookie headers so httpOnly and expiry survive the redirect.
  for (const cookie of source.headers.getSetCookie()) {
    target.headers.append("set-cookie", cookie);
  }
  for (const header of ["cache-control", "expires", "pragma"]) {
    const value = source.headers.get(header);
    if (value) target.headers.set(header, value);
  }
  return target;
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });
  const env = publicSupabaseEnv();

  if (!env) {
    if (isAppPath(request.nextUrl.pathname)) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.search = "?error=config";
      return NextResponse.redirect(url);
    }
    return supabaseResponse;
  }

  const supabase = createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });
        Object.entries(headers).forEach(([key, value]) => {
          supabaseResponse.headers.set(key, value);
        });
      },
    },
  });

  // Refresh happens here. Do not put other work between the client and getClaims().
  let anonymous = false;
  let signedIn = false;
  try {
    const { data, error } = await supabase.auth.getClaims();
    if (error) console.error("session refresh failed", error);
    const claims = data?.claims;
    anonymous = isAnonymousValue(claims?.is_anonymous);
    signedIn = Boolean(claims?.sub) && !anonymous;
  } catch (error) {
    console.error("session refresh failed", error);
  }

  if (isAppPath(request.nextUrl.pathname) && !signedIn) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = anonymous ? "?error=robot" : "";
    return withSessionCookies(NextResponse.redirect(url), supabaseResponse);
  }

  return supabaseResponse;
}
