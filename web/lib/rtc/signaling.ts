import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database";
import {
  parseSignal,
  robotChannelTopic,
  SIGNAL_EVENT,
  type PresenceTrack,
} from "@/lib/protocol";
import type { SignalingHandlers, SignalingPort } from "@/lib/rtc/port";

function robotPresent(state: unknown): boolean {
  if (!state || typeof state !== "object") return false;
  return Object.values(state as Record<string, unknown>).some((metas) => {
    if (!Array.isArray(metas)) return false;
    return metas.some((meta) => {
      return Boolean(meta) && typeof meta === "object" && "role" in meta && meta.role === "robot";
    });
  });
}

function unwrap(value: unknown): unknown {
  if (value && typeof value === "object" && "payload" in value) {
    return (value as { payload: unknown }).payload;
  }
  return value;
}

export function openRobotChannel(
  supabase: SupabaseClient<Database>,
  robotId: string,
  presence: PresenceTrack,
): SignalingPort {
  let channel: RealtimeChannel | null = null;
  let handlers: SignalingHandlers | null = null;

  return {
    start(next) {
      handlers = next;
      channel = supabase.channel(robotChannelTopic(robotId), {
        config: {
          private: true,
          broadcast: { self: false },
          presence: { enabled: true, key: `${presence.role}:${crypto.randomUUID()}` },
        },
      });
      channel.on("broadcast", { event: SIGNAL_EVENT }, (message: unknown) => {
        const parsed = parseSignal(unwrap(message));
        if (parsed) handlers?.onSignal(parsed);
      });
      channel.on("presence", { event: "sync" }, () => {
        handlers?.onRobotPresence(robotPresent(channel?.presenceState()));
      });
      channel.subscribe((status, error) => {
        if (status === "SUBSCRIBED") {
          void channel?.track(presence);
          handlers?.onStatus("joined");
          return;
        }
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.error("signal channel", status, error);
          handlers?.onStatus("error");
          return;
        }
        if (status === "CLOSED") handlers?.onStatus("closed");
      });
    },
    send(message) {
      if (!channel) return;
      void channel
        .send({ type: "broadcast", event: SIGNAL_EVENT, payload: message })
        .then((result) => {
          if (result !== "ok") console.error("signal send failed", result);
        })
        .catch((error: unknown) => {
          console.error("signal send failed", error);
        });
    },
    close() {
      handlers = null;
      if (!channel) return;
      const current = channel;
      channel = null;
      void supabase.removeChannel(current);
    },
  };
}
