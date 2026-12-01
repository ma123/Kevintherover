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
  let closed = false;

  async function join(): Promise<void> {
    // A private channel is authorised by the signed-in user's JWT. Hand it to
    // Realtime before joining: otherwise the join can go out with only the public
    // API key, Realtime checks the policies as `anon`, and answers "Unauthorized".
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (token) {
        await supabase.realtime.setAuth(token);
      } else {
        console.error("signal channel: no session, joining without a user token");
      }
    } catch (error) {
      console.error("signal channel: realtime auth failed", error);
    }
    if (closed) return;

    const current = supabase.channel(robotChannelTopic(robotId), {
      config: {
        private: true,
        broadcast: { self: false },
        presence: { enabled: true, key: `${presence.role}:${crypto.randomUUID()}` },
      },
    });
    channel = current;
    current.on("broadcast", { event: SIGNAL_EVENT }, (message: unknown) => {
      const parsed = parseSignal(unwrap(message));
      if (parsed) handlers?.onSignal(parsed);
    });
    current.on("presence", { event: "sync" }, () => {
      handlers?.onRobotPresence(robotPresent(current.presenceState()));
    });
    current.subscribe((status, error) => {
      if (status === "SUBSCRIBED") {
        void current.track(presence);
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
  }

  return {
    start(next) {
      handlers = next;
      closed = false;
      void join();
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
      closed = true;
      handlers = null;
      if (!channel) return;
      const current = channel;
      channel = null;
      void supabase.removeChannel(current);
    },
  };
}
