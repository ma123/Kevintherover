import type { AutoSample, EventMessage, TelemetryMessage } from "@/lib/protocol";

/** busy: the robot is driven from another window (or another operator). */
export type LinkState = "offline" | "connecting" | "live" | "reconnecting" | "busy";

export type ConnectionSnapshot = {
  robotId: string;
  link: LinkState;
  online: boolean;
  /** In the channel with the camera off. No call is placed until it is woken. */
  standby: boolean;
  telemetry: TelemetryMessage | null;
  event: EventMessage | null;
  stream: MediaStream | null;
  /** The phone's other camera, when it can send both at once. Null otherwise. */
  pip: MediaStream | null;
  /** Who drives. Null with no call, or from an app without Auto. */
  auto: AutoSample | null;
  /** A request for Auto on its way: waiting, or given up after a few seconds. */
  autoAsk: "waiting" | "failed" | null;
  error: string | null;
  pingMs: number | null;
};

export function emptySnapshot(robotId: string): ConnectionSnapshot {
  return {
    robotId,
    // Until presence shows the phone, nothing is connecting yet: the robot is asleep.
    link: "offline",
    online: false,
    standby: false,
    telemetry: null,
    event: null,
    stream: null,
    pip: null,
    auto: null,
    autoAsk: null,
    error: null,
    pingMs: null,
  };
}
