import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

// Next.js 16 renamed middleware to proxy. It runs on Node.js now (the old middleware
// ran on the edge runtime); the Supabase session refresh works the same on both.
export async function proxy(request: NextRequest) {
  return updateSession(request);
}

// Only pages that read the session cookie. Articles, tools and the home page never do,
// so they skip the refresh and are served without a round trip to Supabase. The API
// routes take a bearer token or no auth at all.
export const config = {
  matcher: ["/app", "/app/:path*", "/auth/:path*", "/login"],
};
