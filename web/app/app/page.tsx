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
  const { data, error } = await supabase.auth.getUser();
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

  const { data: robots, error: listError } = await supabase
    .from("robots")
    .select("id, name, last_seen_at, created_at")
    .order("created_at", { ascending: true });

  if (listError) console.error("list robots failed", listError);

  return (
    <MissionControl
      email={data.user.email ?? null}
      loadError={listError ? "I couldn't load your robots. Refresh the page." : null}
      robots={
        listError
          ? []
          : (robots ?? []).map((robot) => ({
              id: robot.id,
              name: robot.name,
              lastSeenAt: robot.last_seen_at,
              createdAt: robot.created_at,
            }))
      }
    />
  );
}
