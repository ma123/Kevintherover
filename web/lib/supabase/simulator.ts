import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database";
import { publicSupabaseEnv } from "@/lib/env";

/**
 * A separate auth store so the simulator can be an anonymous robot
 * in the same browser as the signed-in operator.
 */
export function createSimulatorClient() {
  const env = publicSupabaseEnv();
  if (!env) return null;
  return createSupabaseClient<Database>(env.url, env.anonKey, {
    auth: {
      persistSession: true,
      storageKey: "kevin-robot-simulator",
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  });
}
