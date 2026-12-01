import { redirect } from "next/navigation";
import { Kevin } from "@/components/Kevin";
import { LoginForm } from "@/components/LoginForm";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { isAnonymousValue } from "@/lib/auth";
import { publicSupabaseEnv } from "@/lib/env";
import { loginError, loginErrors } from "@/lib/login-errors";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const raw = Array.isArray(params.error) ? params.error[0] : params.error;
  const code = loginError(raw ?? null);
  const configured = publicSupabaseEnv() !== null;

  // With an error to show, never bounce to /app: that is how a stale session looped.
  if (configured && !code) {
    let sub: unknown;
    let anonymous = false;
    try {
      const supabase = await createClient();
      const { data, error } = await supabase.auth.getClaims();
      if (error) console.error("login session check failed", error);
      sub = data?.claims?.sub;
      anonymous = isAnonymousValue(data?.claims?.is_anonymous);
    } catch (error) {
      console.error("login session check failed", error);
    }
    if (sub && !anonymous) redirect("/app");
  }

  const notice = !configured
    ? loginErrors.config
    : code
      ? loginErrors[code]
      : null;

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main id="main" className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 py-10">
        <Kevin decorative className="mb-6 w-28" />
        {configured ? (
          <LoginForm notice={notice} />
        ) : (
          <div className="border-2 border-ink bg-cream p-5" role="status">
            <h1 className="font-display text-4xl font-semibold">Sign in</h1>
            <p className="mt-3 text-lg">{loginErrors.config}</p>
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
