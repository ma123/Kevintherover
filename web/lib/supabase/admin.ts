import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database";
import { publicSupabaseEnv } from "@/lib/env";

/**
 * Service-role client. Import this only from Route Handlers.
 * It bypasses row-level security. Never import it from a Client Component.
 */
export function createAdminClient() {
  if (typeof window !== "undefined") {
    throw new Error("The service role client is server-only.");
  }

  const env = publicSupabaseEnv();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
  if (!env || !serviceKey) return null;

  return createClient<Database>(env.url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
