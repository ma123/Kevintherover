import type { EventMessage, TelemetryMessage } from "@/lib/protocol";

export type LinkState = "offline" | "connecting" | "live" | "reconnecting";

export type ConnectionSnapshot = {
  robotId: string;
  link: LinkState;
  online: boolean;
  telemetry: TelemetryMessage | null;
  event: EventMessage | null;
  stream: MediaStream | null;
  error: string | null;
  pingMs: number | null;
};

export function emptySnapshot(robotId: string): ConnectionSnapshot {
  return {
    robotId,
    // Until presence shows the phone, nothing is connecting yet: the robot is asleep.
    link: "offline",
    online: false,
    telemetry: null,
    event: null,
    stream: null,
    error: null,
    pingMs: null,
  };
}
