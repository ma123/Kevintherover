import { NextResponse } from "next/server";
import {
  healthEmail,
  isAuthorized,
  isHealthKind,
  OFFLINE_SECONDS,
  readHealthSecret,
  UNPLUGGED_SECONDS,
} from "@/lib/camera-health";
import { readAlertSender, sendMotionEmail } from "@/lib/motion-alert";
import { absoluteUrl } from "@/lib/site";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const noStore = { "Cache-Control": "no-store" };

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: noStore });
}

/**
 * Called every two minutes by a scheduled job in Supabase (pg_cron + pg_net), with the
 * shared CAMERA_HEALTH_SECRET. Asks the database which cameras went offline, came back,
 * or are off the charger since the last run (each change claimed once), and e-mails
 * their owners. A failed e-mail is released, so the next run tries again.
 */
export async function POST(request: Request) {
  const secret = readHealthSecret();
  if (!secret) return json({ error: "Camera health is not configured." }, 503);
  if (!isAuthorized(request.headers.get("authorization"), secret)) {
    return json({ error: "Not allowed." }, 401);
  }

  const admin = createAdminClient();
  const sender = readAlertSender();
  if (!admin || !sender) return json({ error: "Alerts are not configured." }, 503);

  const { data: changes, error } = await admin.rpc("claim_health_alerts", {
    p_offline_seconds: OFFLINE_SECONDS,
    p_unplugged_seconds: UNPLUGGED_SECONDS,
  });
  if (error) {
    console.error("camera health claim failed", error);
    return json({ error: "Could not check the cameras." }, 502);
  }

  let sent = 0;
  let failed = 0;
  const appUrl = absoluteUrl("/app");
  for (const change of changes ?? []) {
    if (!isHealthKind(change.kind)) continue;
    const { data: owner } = await admin.auth.admin.getUserById(change.owner_id);
    const to = owner?.user?.email;
    const result = to
      ? await sendMotionEmail({
          sender,
          to,
          email: healthEmail({ kind: change.kind, cameraName: change.name, battery: change.battery, appUrl }),
        })
      : { ok: false as const, status: 0 };
    if (result.ok) {
      sent += 1;
      continue;
    }
    failed += 1;
    console.error("camera health e-mail failed", change.kind, result.status);
    // "Back online" is not tried again: by then it is old news.
    if (change.kind !== "online") {
      await admin.rpc("release_health_alert", { p_robot_id: change.robot_id, p_kind: change.kind });
    }
  }
  return json({ checked: true, sent, failed });
}
