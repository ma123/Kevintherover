import type { PowerCommand, RobotMode, RobotPresence, SignalMessage } from "@/lib/protocol";

export type SignalingHandlers = {
  onSignal: (message: SignalMessage) => void;
  onRobotPresence: (presence: RobotPresence) => void;
  onStatus: (status: "joined" | "error" | "closed") => void;
};

/** A private robot:<id> channel. Implementations must not echo our own broadcasts. */
export type SignalingPort = {
  start(handlers: SignalingHandlers): void;
  send(message: SignalMessage): void;
  /** Operator to phone: wake, standby, or off. Works without a call, so it reaches a phone on standby. */
  sendPower(command: PowerCommand): void;
  /** Operator to phone: switch between robot and camera now. Also works on standby. */
  sendMode(mode: RobotMode): void;
  /**
   * Best effort while the page goes away (pagehide). The socket is torn down with the page
   * before a message on it leaves, so this goes over HTTP with keepalive. Optional.
   */
  sendOnUnload?(message: SignalMessage): void;
  close(): void;
};
