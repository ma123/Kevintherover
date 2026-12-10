import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { publicSupabaseEnv } from "@/lib/env";
import {
  ALERT_GAP_SECONDS,
  isFresh,
  motionEmail,
  readAlertSender,
  sendMotionEmail,
  tamperEmail,
} from "@/lib/motion-alert";
import { createRateLimiter } from "@/lib/rate-limit";
import { absoluteUrl } from "@/lib/site";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const noStore = { "Cache-Control": "no-store" };

/** The phone asks after each event (30 s apart at the least); this only stops a loop. */
const allowCaller = createRateLimiter(10, 10 * 60 * 1000);

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: noStore });
}

/**
 * A camera phone wrote an event: motion, or the camera covered or moved. If its owner
 * wants that kind of alert, e-mail them, at most once every ALERT_GAP_SECONDS per camera
 * and kind (motion and tamper have separate switches and throttles). The phone says nothing about the
 * event: the web reads the newest one itself, so a phone cannot send made-up alerts.
 */
export async function POST(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
  if (!token) return json({ error: "Sign in first." }, 401);

  const env = publicSupabaseEnv();
  const admin = createAdminClient();
  if (!env || !admin) return json({ error: "Alerts are not configured." }, 503);

  const caller = createClient(env.url, env.anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: auth, error: authError } = await caller.auth.getUser(token);
  if (authError || !auth.user) return json({ error: "That session is not valid." }, 401);
  if (!allowCaller(auth.user.id)) return json({ sent: false, reason: "busy" }, 429);

  const { data: robot, error: robotError } = await admin
    .from("robots")
    .select("id, name, owner_id, mode, motion_alerts, health_alerts")
    .eq("device_user_id", auth.user.id)
    .maybeSingle();
  if (robotError) {
    console.error("motion alert robot failed", robotError);
    return json({ error: "Could not find the camera." }, 502);
  }
  if (!robot) return json({ error: "This phone is not a robot." }, 403);
  if (robot.mode !== "camera" || !robot.owner_id || (!robot.motion_alerts && !robot.health_alerts)) {
    return json({ sent: false, reason: "off" });
  }

  const { data: event, error: eventError } = await admin
    .from("camera_events")
    .select("at, score, kind")
    .eq("robot_id", robot.id)
    .order("at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (eventError) {
    console.error("motion alert event failed", eventError);
    return json({ error: "Could not read the motion event." }, 502);
  }
  if (!event || !isFresh(event.at, Date.now())) return json({ sent: false, reason: "stale" });

  // Covered and moved go by the health switch and their own throttle; motion by its own.
  const tamper = event.kind === "covered" || event.kind === "moved" ? event.kind : null;
  if (tamper ? !robot.health_alerts : !robot.motion_alerts) return json({ sent: false, reason: "off" });

  const sender = readAlertSender();
  if (!sender) return json({ error: "E-mail is not configured." }, 503);

  const claim = tamper ? "claim_tamper_alert" : "claim_motion_alert";
  const release = tamper ? "release_tamper_alert" : "release_motion_alert";
  const { data: claimed, error: claimError } = await admin.rpc(claim, {
    p_robot_id: robot.id,
    p_gap_seconds: ALERT_GAP_SECONDS,
  });
  if (claimError) {
    console.error("motion alert claim failed", claimError);
    return json({ error: "Could not check the last alert." }, 502);
  }
  if (!claimed) return json({ sent: false, reason: "recent" });

  const { data: owner, error: ownerError } = await admin.auth.admin.getUserById(robot.owner_id);
  const to = owner?.user?.email;
  if (ownerError || !to) {
    console.error("motion alert owner failed", ownerError);
    await admin.rpc(release, { p_robot_id: robot.id });
    return json({ error: "The owner has no e-mail address." }, 502);
  }

  const sent = await sendMotionEmail({
    sender,
    to,
    email: tamper
      ? tamperEmail({ cameraName: robot.name, kind: tamper, appUrl: absoluteUrl("/app") })
      : motionEmail({ cameraName: robot.name, score: event.score, appUrl: absoluteUrl("/app") }),
  });
  if (!sent.ok) {
    console.error("motion alert send failed", sent.status);
    await admin.rpc(release, { p_robot_id: robot.id });
    return json({ error: "Could not send the e-mail." }, 502);
  }
  return json({ sent: true });
}
