import type { SignalMessage } from "@/lib/protocol";

export type SignalingHandlers = {
  onSignal: (message: SignalMessage) => void;
  onRobotPresence: (online: boolean) => void;
  onStatus: (status: "joined" | "error" | "closed") => void;
};

/** A private robot:<id> channel. Implementations must not echo our own broadcasts. */
export type SignalingPort = {
  start(handlers: SignalingHandlers): void;
  send(message: SignalMessage): void;
  close(): void;
};
