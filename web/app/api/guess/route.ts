import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { originAllowed } from "@/lib/origin";
import { createRateLimiter } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { CROSSING_KM, parseGuessKm } from "@/lib/tools/calc";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VOTER_COOKIE = "kevin_guess";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 10 guesses per IP per 10 minutes. Changing your mind is allowed, a script is not. */
const allowGuess = createRateLimiter(10, 10 * 60 * 1000);

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "unknown";
}

type Counts = { km: number; count: number }[];

async function readCounts(): Promise<{ counts: Counts; total: number } | null> {
  const supabase = createAdminClient();
  if (!supabase) return null;
  // Counted in the database: one row per 0.1 km, however many people guessed.
  const { data, error } = await supabase.rpc("breakdown_guess_counts");
  if (error) {
    console.error("guess counts failed", error);
    return null;
  }
  const map = new Map<number, number>();
  let total = 0;
  for (const row of data ?? []) {
    const km = parseGuessKm(Number(row.km));
    const count = Number(row.count);
    if (km === null || !Number.isFinite(count)) continue;
    map.set(km, (map.get(km) ?? 0) + count);
    total += count;
  }
  const counts: Counts = [];
  for (let tenth = 0; tenth <= Math.round(CROSSING_KM * 10); tenth += 1) {
    const km = tenth / 10;
    counts.push({ km, count: map.get(km) ?? 0 });
  }
  return { counts, total };
}

async function myGuess(): Promise<number | null> {
  const voter = (await cookies()).get(VOTER_COOKIE)?.value ?? "";
  if (!UUID.test(voter)) return null;
  const supabase = createAdminClient();
  if (!supabase) return null;
  const { data } = await supabase.from("breakdown_guesses").select("km").eq("voter_id", voter).maybeSingle();
  return data ? parseGuessKm(Number(data.km)) : null;
}

export async function GET() {
  const result = await readCounts();
  if (!result) {
    return NextResponse.json({ ok: false, message: "The guesses are resting. Try again later." }, { status: 503 });
  }
  return NextResponse.json(
    { ok: true, ...result, mine: await myGuess() },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!originAllowed(request.headers.get("origin"), host)) {
    return NextResponse.json({ ok: false, message: "That came from somewhere else." }, { status: 403 });
  }
  if (!allowGuess(clientIp(request))) {
    return NextResponse.json({ ok: false, message: "Slow down. Try again in a few minutes." }, { status: 429 });
  }

  let body: Record<string, unknown> = {};
  try {
    const parsed: unknown = await request.json();
    if (parsed && typeof parsed === "object") body = parsed as Record<string, unknown>;
  } catch {
    body = {};
  }
  // Honeypot: people do not see this field.
  if (typeof body.company === "string" && body.company.trim()) {
    return NextResponse.json({ ok: true, message: "Thanks." });
  }
  const km = parseGuessKm(body.km);
  if (km === null) {
    return NextResponse.json({ ok: false, message: `Pick a point between 0.0 and ${CROSSING_KM} km.` }, { status: 400 });
  }

  const supabase = createAdminClient();
  if (!supabase) {
    return NextResponse.json({ ok: false, message: "The guesses are resting. Try again later." }, { status: 503 });
  }

  const jar = await cookies();
  const existing = jar.get(VOTER_COOKIE)?.value ?? "";
  const voter = UUID.test(existing) ? existing : crypto.randomUUID();

  const { error } = await supabase
    .from("breakdown_guesses")
    .upsert({ voter_id: voter, km, updated_at: new Date().toISOString() }, { onConflict: "voter_id" });
  if (error) {
    console.error("guess insert failed", error);
    return NextResponse.json({ ok: false, message: "That did not save. Try again." }, { status: 500 });
  }

  jar.set(VOTER_COOKIE, voter, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/guess",
    maxAge: 60 * 60 * 24 * 365,
  });

  const result = await readCounts();
  return NextResponse.json({ ok: true, message: `Saved: ${km.toFixed(1)} km.`, mine: km, ...(result ?? {}) });
}
