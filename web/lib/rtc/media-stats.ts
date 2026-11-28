export type OutboundVideoStats = {
  bitrateKbps: number;
  fps: number;
  width: number;
  height: number;
  lossPct: number;
  rttMs: number;
};

type StatRecord = {
  type?: string;
  kind?: string;
  bytesSent?: number;
  framesPerSecond?: number;
  frameWidth?: number;
  frameHeight?: number;
  roundTripTime?: number;
  fractionLost?: number;
};

export function readOutboundVideo(
  report: Iterable<StatRecord>,
  previousBytes: number,
  previousMs: number,
  nowMs: number,
): { stats: OutboundVideoStats; bytes: number } {
  let outbound: StatRecord | null = null;
  let remote: StatRecord | null = null;
  for (const stat of report) {
    if (stat.kind !== "video") continue;
    if (stat.type === "outbound-rtp") outbound = stat;
    if (stat.type === "remote-inbound-rtp") remote = stat;
  }
  const bytes = outbound?.bytesSent ?? previousBytes;
  const dt = Math.max(0, nowMs - previousMs) / 1000;
  const bitrateKbps = dt > 0 ? Math.max(0, ((bytes - previousBytes) * 8) / 1000 / dt) : 0;
  return {
    bytes,
    stats: {
      bitrateKbps: Math.round(bitrateKbps),
      fps: Math.round(outbound?.framesPerSecond ?? 0),
      width: outbound?.frameWidth ?? 0,
      height: outbound?.frameHeight ?? 0,
      lossPct: Math.round((remote?.fractionLost ?? 0) * 1000) / 10,
      rttMs: Math.round((remote?.roundTripTime ?? 0) * 1000),
    },
  };
}
