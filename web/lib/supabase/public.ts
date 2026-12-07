import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database";
import { publicSupabaseEnv } from "@/lib/env";

/**
 * Anon client for the public site: no cookies, no session. It only sees what
 * row-level security gives anon, such as public trips. Responses are cached for
 * five minutes so the landing page does not hit the database on every visit.
 */
export function createPublicClient() {
  const env = publicSupabaseEnv();
  if (!env) return null;
  return createClient<Database>(env.url, env.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: (input, init) => fetch(input, { ...init, next: { revalidate: 300 } }),
    },
  });
}
