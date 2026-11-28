import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/lib/database";
import { publicSupabaseEnv } from "@/lib/env";

export function createClient() {
  const env = publicSupabaseEnv();
  if (!env) {
    throw new Error("Supabase is not configured.");
  }
  return createBrowserClient<Database>(env.url, env.anonKey);
}
