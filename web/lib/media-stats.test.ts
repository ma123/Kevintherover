import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readOutboundVideo } from "./rtc/media-stats.ts";

describe("readOutboundVideo", () => {
  it("turns a byte delta into kilobits per second", () => {
    const report = [
      {
        type: "outbound-rtp",
        kind: "video",
        bytesSent: 20_000,
        framesPerSecond: 10,
        frameWidth: 320,
        frameHeight: 240,
      },
      { type: "remote-inbound-rtp", kind: "video", roundTripTime: 0.04, fractionLost: 0.02 },
    ];
    const read = readOutboundVideo(report, 10_000, 0, 1000);
    assert.equal(read.stats.bitrateKbps, 80);
    assert.equal(read.stats.fps, 10);
    assert.equal(read.stats.rttMs, 40);
    assert.equal(read.stats.lossPct, 2);
    assert.equal(read.bytes, 20_000);
  });
});
