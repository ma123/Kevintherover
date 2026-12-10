import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { countSince, scoreLabel, type CameraEvent } from "./camera-events.ts";

const now = Date.parse("2026-12-10T15:00:00Z");
const at = (hoursAgo: number, id = hoursAgo): CameraEvent => ({
  id,
  at: new Date(now - hoursAgo * 3_600_000).toISOString(),
  score: 0.1,
});

describe("countSince", () => {
  it("counts the last 24 hours only", () => {
    assert.equal(countSince([at(0.1), at(5), at(23.9), at(24), at(48)], now), 3);
  });

  it("ignores events from the future and bad dates", () => {
    assert.equal(countSince([at(-1), { id: 9, at: "nope", score: 0.1 }], now), 0);
  });
});

describe("scoreLabel", () => {
  it("shows a percentage of the picture", () => {
    assert.equal(scoreLabel(0.123), "12% of the picture");
    assert.equal(scoreLabel(0.001), "1% of the picture");
    assert.equal(scoreLabel(2), "100% of the picture");
  });
});
