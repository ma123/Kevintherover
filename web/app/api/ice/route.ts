import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { fetchTurnIceServers, STUN_FALLBACK } from "@/lib/ice";
import { publicSupabaseEnv } from "@/lib/env";
import { createRateLimiter } from "@/lib/rate-limit";

export const runtime = "nodejs";

const noStore = { "Cache-Control": "no-store" };

/**
 * TURN relays are billed by traffic. The web caches credentials for 10 minutes and
 * the phone asks once per call, so 30 per user per 10 minutes is plenty. Past that
 * the caller gets plain STUN, which still works on most networks.
 */
const allowTurn = createRateLimiter(30, 10 * 60 * 1000);

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: noStore });
}

export async function GET(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
  if (!token) {
    return json({ error: "Sign in first." }, 401);
  }

  const env = publicSupabaseEnv();
  if (!env) {
    return json({ error: "Auth is not configured." }, 503);
  }

  // The token rides along so the robots query below runs under the caller's RLS.
  const supabase = createClient(env.url, env.anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) {
    console.error("ice auth failed", error);
    return json({ error: "That session is not valid." }, 401);
  }

  // Anyone can mint an anonymous session with the public anon key, so "signed in"
  // alone would hand free TURN relay to the whole internet. Only the two ends of a
  // paired robot get credentials: the operator (owner) and the robot's phone.
  const { data: paired, error: pairedError } = await supabase
    .from("robots")
    .select("id")
    .not("owner_id", "is", null)
    .limit(1);
  if (pairedError) {
    console.error("ice robot check failed", pairedError);
    return json({ error: "Could not check your robots." }, 502);
  }
  if (!paired || paired.length === 0) {
    return json({ error: "Pair a robot first." }, 403);
  }

  if (!allowTurn(data.user.id)) {
    return json({ iceServers: STUN_FALLBACK });
  }

  const keyId = process.env.CLOUDFLARE_TURN_KEY_ID?.trim() ?? "";
  const apiToken = process.env.CLOUDFLARE_TURN_API_TOKEN?.trim() ?? "";
  if (!keyId || !apiToken) {
    return json({ iceServers: STUN_FALLBACK });
  }

  const turned = await fetchTurnIceServers({ keyId, apiToken });
  if (!turned.ok) {
    console.error("cloudflare turn failed", turned.status, turned.detail);
    return json({ error: "Could not fetch TURN credentials." }, 502);
  }

  return json({ iceServers: turned.iceServers });
}
