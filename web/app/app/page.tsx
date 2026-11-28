import { redirect } from "next/navigation";
import { RobotManager } from "@/components/RobotManager";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { isAnonymousValue } from "@/lib/auth";
import { publicSupabaseEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "./actions";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Your robots",
  robots: { index: false, follow: false },
};

export default async function RobotsPage() {
  if (!publicSupabaseEnv()) redirect("/login?error=config");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    if (error) console.error("app session failed", error);
    redirect("/login");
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
    <div className="flex min-h-screen flex-col">
      <SiteHeader
        action={
          <form action={signOut}>
            <button
              type="submit"
              className="border-2 border-cream px-3 py-1.5 text-sm font-semibold text-cream"
            >
              Sign out
            </button>
          </form>
        }
      />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        <h1 className="font-display text-4xl font-semibold tracking-tight">Your robots</h1>
        {data.user.email ? (
          <p className="mt-2 text-sm">Signed in as {data.user.email}</p>
        ) : null}
        <div className="mt-6">
          {listError ? (
            <p className="border-2 border-ink bg-rust px-4 py-3" role="alert">
              I couldn&apos;t load your robots. Refresh the page.
            </p>
          ) : (
            <RobotManager
              robots={(robots ?? []).map((robot) => ({
                id: robot.id,
                name: robot.name,
                lastSeenAt: robot.last_seen_at,
                createdAt: robot.created_at,
              }))}
            />
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
