import { isAuthApiError } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { MissionControl } from "@/components/mission/MissionControl";
import { isAnonymousValue } from "@/lib/auth";
import { publicSupabaseEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Mission control",
  robots: { index: false, follow: false },
};

export default async function RobotsPage() {
  if (!publicSupabaseEnv()) redirect("/login?error=config");

  const supabase = await createClient();
  // The robots and the best trip load alongside the session check: one round trip, not
  // three. They run under the caller's RLS and are only used once the check passes.
  const [{ data, error }, robotResult, bestResult] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from("robots").select("id, name, last_seen_at, created_at, mode").order("created_at", { ascending: true }),
    supabase.from("trips").select("distance_m, robot_id").order("distance_m", { ascending: false }).limit(1),
  ]);
  if (error || !data.user) {
    if (error) console.error("app session failed", error);
    // Auth rejected the session: clear the cookies, or /login would bounce straight back.
    if (!error || isAuthApiError(error)) {
      if (error?.status === 429) redirect("/login?error=busy");
      redirect("/auth/expired");
    }
    // Network or Auth outage: keep the session, but don't bounce.
    redirect("/login?error=busy");
  }
  if (isAnonymousValue(data.user.is_anonymous)) {
    redirect("/login?error=robot");
  }

  const { data: robots, error: listError } = robotResult;
  if (listError) console.error("list robots failed", listError);

  // Best distance so far, over this operator's robots only. RLS already keeps other
  // people's trips out; the robot check is a second guard.
  const ids = new Set((robots ?? []).map((robot) => robot.id));
  let bestDistanceM: number | null = null;
  if (ids.size > 0) {
    if (bestResult.error) console.error("best trip failed", bestResult.error);
    const best = bestResult.data?.[0];
    bestDistanceM = best && ids.has(best.robot_id) ? best.distance_m : 0;
  }

  return (
    <MissionControl
      email={data.user.email ?? null}
      bestDistanceM={bestDistanceM}
      loadError={listError ? "I couldn't load your robots. Refresh the page." : null}
      robots={
        listError
          ? []
          : (robots ?? []).map((robot) => ({
              id: robot.id,
              name: robot.name,
              lastSeenAt: robot.last_seen_at,
              createdAt: robot.created_at,
              mode: robot.mode,
            }))
      }
    />
  );
}
