"use server";

import { revalidatePath } from "next/cache";
import { isAnonymousValue } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { normalizeNote, normalizeTripId } from "@/lib/trips";

export type TripActionResult = { ok: boolean; message: string } | null;

async function operator() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user || isAnonymousValue(data.user.is_anonymous)) {
    if (error) console.error("operator check failed", error);
    return { supabase, ok: false as const };
  }
  return { supabase, ok: true as const };
}

/** Row-level security limits the update to the owner's trips; 0 rows means not theirs. */
async function updateTrip(id: string, values: { is_public?: boolean; note?: string | null }): Promise<TripActionResult> {
  const gate = await operator();
  if (!gate.ok) return { ok: false, message: "Sign in to change a trip." };
  const { data, error } = await gate.supabase.from("trips").update(values).eq("id", id).select("id");
  if (error || !data?.length) {
    if (error) console.error("trip update failed", error);
    return { ok: false, message: "I couldn't save that trip." };
  }
  revalidatePath("/app/trips");
  revalidatePath(`/app/trips/${id}`);
  revalidatePath("/");
  return { ok: true, message: "Saved." };
}

export async function setTripPublic(_previous: TripActionResult, formData: FormData): Promise<TripActionResult> {
  const id = normalizeTripId(String(formData.get("id") ?? ""));
  if (!id) return { ok: false, message: "I couldn't find that trip." };
  const result = await updateTrip(id, { is_public: formData.get("public") === "true" });
  if (result?.ok) {
    return { ok: true, message: formData.get("public") === "true" ? "Public. The ends of the route stay hidden." : "Private." };
  }
  return result;
}

export async function saveTripNote(_previous: TripActionResult, formData: FormData): Promise<TripActionResult> {
  const id = normalizeTripId(String(formData.get("id") ?? ""));
  if (!id) return { ok: false, message: "I couldn't find that trip." };
  let note: string | null;
  try {
    note = normalizeNote(String(formData.get("note") ?? ""));
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "That note won't fit." };
  }
  return updateTrip(id, { note });
}
