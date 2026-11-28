import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { fetchTurnIceServers, STUN_FALLBACK } from "@/lib/ice";
import { publicSupabaseEnv } from "@/lib/env";

export const runtime = "nodejs";

const noStore = { "Cache-Control": "no-store" };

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

  const supabase = createClient(env.url, env.anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) {
    console.error("ice auth failed", error);
    return json({ error: "That session is not valid." }, 401);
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
