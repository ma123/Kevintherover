import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database";
import {
  parseSignal,
  MODE_EVENT,
  POWER_EVENT,
  readRobotPresence,
  robotChannelTopic,
  SIGNAL_EVENT,
  type PowerCommand,
  type PresenceTrack,
  type RobotMode,
} from "@/lib/protocol";
import type { SignalingHandlers, SignalingPort } from "@/lib/rtc/port";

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
      handlers?.onRobotPresence(readRobotPresence(current.presenceState()));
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

  function broadcast(event: string, payload: unknown): void {
    if (!channel) return;
    void channel
      .send({ type: "broadcast", event, payload })
      .then((result) => {
        if (result !== "ok") console.error(`${event} send failed`, result);
      })
      .catch((error: unknown) => {
        console.error(`${event} send failed`, error);
      });
  }

  return {
    start(next) {
      handlers = next;
      closed = false;
      void join();
    },
    send(message) {
      broadcast(SIGNAL_EVENT, message);
    },
    sendPower(command: PowerCommand) {
      broadcast(POWER_EVENT, command);
    },
    sendMode(mode: RobotMode) {
      broadcast(MODE_EVENT, { mode });
    },
    sendOnUnload(message) {
      // Seen live: a reload's bye on the socket never reached the phone, so the trip only
      // closed after 10 idle minutes instead of 60 s. This is Realtime's REST broadcast
      // (what httpSend() posts), with keepalive so it outlives the page.
      const current = channel;
      if (!current) return;
      try {
        const url = new URL(current.broadcastEndpointURL);
        url.pathname += `/${encodeURIComponent(current.subTopic)}/events/${encodeURIComponent(SIGNAL_EVENT)}`;
        if (current.private) url.searchParams.set("private", "true");
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
          apikey: supabase.realtime.apiKey ?? "",
        };
        const token = supabase.realtime.accessTokenValue;
        if (token) headers.Authorization = `Bearer ${token}`;
        void fetch(url, { method: "POST", headers, body: JSON.stringify(message), keepalive: true }).catch(
          () => undefined,
        );
      } catch {
        // The socket copy still goes out; this one is only a second chance.
      }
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
