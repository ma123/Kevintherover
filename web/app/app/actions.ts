"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAnonymousValue } from "@/lib/auth";
import {
  claimErrorMessage,
  normalizePairCode,
  normalizeRobotId,
} from "@/lib/pair-code";
import { createClient } from "@/lib/supabase/server";

export type ActionResult = { ok: boolean; message: string } | null;

const NAME_OK = /^[^\u0000-\u001F]{1,64}$/;

async function operator() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    if (error) console.error("operator check failed", error);
    return { supabase, user: null, message: "Sign in to drive a robot." };
  }
  if (isAnonymousValue(data.user.is_anonymous)) {
    return {
      supabase,
      user: null,
      message: "Robot sessions cannot open mission control. Sign in with email.",
    };
  }
  return { supabase, user: data.user, message: null };
}

export async function claimRobot(
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const code = normalizePairCode(String(formData.get("code") ?? ""));
  if (!code) {
    return {
      ok: false,
      message: "A pairing code is 6 characters, with no I, O, 0, or 1.",
    };
  }

  const gate = await operator();
  if (!gate.user) return { ok: false, message: gate.message ?? "Sign in to drive a robot." };

  const { data, error } = await gate.supabase.rpc("claim_robot", { p_code: code });
  if (error || !data) {
    console.error("claim_robot failed", error);
    return {
      ok: false,
      message: error ? claimErrorMessage(error.message) : "I could not pair that robot.",
    };
  }

  revalidatePath("/app");
  return { ok: true, message: "Paired. This robot is yours." };
}

export async function renameRobot(
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const id = normalizeRobotId(String(formData.get("id") ?? ""));
  const name = String(formData.get("name") ?? "").trim();
  if (!id) return { ok: false, message: "I couldn't find that robot." };
  if (!NAME_OK.test(name)) {
    return { ok: false, message: "Use a name of 1 to 64 characters." };
  }

  const gate = await operator();
  if (!gate.user) return { ok: false, message: gate.message ?? "Sign in to drive a robot." };

  const { data, error } = await gate.supabase
    .from("robots")
    .update({ name })
    .eq("id", id)
    .select("id");

  if (error) {
    console.error("rename robot failed", error);
    return { ok: false, message: "I couldn't save that name. Try again." };
  }
  if (!data || data.length === 0) {
    return { ok: false, message: "You can only rename your own robot." };
  }

  revalidatePath("/app");
  return { ok: true, message: "Name saved." };
}

export async function removeRobot(
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const id = normalizeRobotId(String(formData.get("id") ?? ""));
  if (!id) return { ok: false, message: "I couldn't find that robot." };

  const gate = await operator();
  if (!gate.user) return { ok: false, message: gate.message ?? "Sign in to drive a robot." };

  const { data, error } = await gate.supabase
    .from("robots")
    .delete()
    .eq("id", id)
    .select("id");

  if (error) {
    console.error("remove robot failed", error);
    return { ok: false, message: "I couldn't remove that robot. Try again." };
  }
  if (!data || data.length === 0) {
    return { ok: false, message: "You can only remove your own robot." };
  }

  revalidatePath("/app");
  return { ok: true, message: "Robot removed. The phone will ask to be paired again." };
}

export async function signOut() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();
  if (error) console.error("sign out failed", error);
  redirect("/");
}
