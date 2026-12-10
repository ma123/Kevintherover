"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAnonymousValue } from "@/lib/auth";
import {
  claimErrorMessage,
  normalizePairCode,
  normalizeRobotId,
} from "@/lib/pair-code";
import { isRobotMode } from "@/lib/protocol";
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

/**
 * Robot or camera. Saved on the robot row, so the phone keeps it across restarts; the
 * caller also broadcasts it so the phone switches at once.
 */
export async function setRobotMode(id: string, mode: string): Promise<ActionResult> {
  const robotId = normalizeRobotId(id);
  if (!robotId) return { ok: false, message: "I couldn't find that robot." };
  if (!isRobotMode(mode)) return { ok: false, message: "Pick robot or camera." };

  const gate = await operator();
  if (!gate.user) return { ok: false, message: gate.message ?? "Sign in to drive a robot." };

  const { data, error } = await gate.supabase
    .from("robots")
    .update({ mode })
    .eq("id", robotId)
    .select("id");

  if (error) {
    console.error("set robot mode failed", error);
    return { ok: false, message: "I couldn't switch the mode. Try again." };
  }
  if (!data || data.length === 0) {
    return { ok: false, message: "You can only switch your own robot." };
  }
  return { ok: true, message: mode === "camera" ? "Camera mode." : "Robot mode." };
}

/** Which e-mail alerts a camera sends: motion, or its health (covered, moved). */
type AlertSwitch = "motion_alerts" | "health_alerts";

async function setAlertSwitch(id: string, column: AlertSwitch, on: boolean): Promise<ActionResult> {
  const robotId = normalizeRobotId(id);
  if (!robotId) return { ok: false, message: "I couldn't find that camera." };
  if (typeof on !== "boolean") return { ok: false, message: "Pick on or off." };

  const gate = await operator();
  if (!gate.user) return { ok: false, message: gate.message ?? "Sign in to change alerts." };

  const change = column === "motion_alerts" ? { motion_alerts: on } : { health_alerts: on };
  const { data, error } = await gate.supabase.from("robots").update(change).eq("id", robotId).select("id");

  if (error) {
    console.error("set alerts failed", column, error);
    return { ok: false, message: "I couldn't change the alerts. Try again." };
  }
  if (!data || data.length === 0) {
    return { ok: false, message: "You can only change your own camera." };
  }
  return { ok: true, message: on ? "Alerts on." : "Alerts off." };
}

/** E-mail the owner when this camera is covered or moved (at most every 10 minutes). */
export async function setHealthAlerts(id: string, on: boolean): Promise<ActionResult> {
  return setAlertSwitch(id, "health_alerts", on);
}

/** E-mail the owner when this camera sees motion (at most every 10 minutes). */
export async function setMotionAlerts(id: string, on: boolean): Promise<ActionResult> {
  return setAlertSwitch(id, "motion_alerts", on);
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
