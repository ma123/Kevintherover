import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { clipPath, clipState, countSince, eventLabel, isTamper, scoreLabel, type CameraEvent } from "./camera-events.ts";

const now = Date.parse("2026-12-10T15:00:00Z");
const at = (hoursAgo: number, id = hoursAgo): CameraEvent => ({
  id,
  at: new Date(now - hoursAgo * 3_600_000).toISOString(),
  score: 0.1,
  clip_id: null,
  kind: "motion",
});

describe("countSince", () => {
  it("counts the last 24 hours only", () => {
    assert.equal(countSince([at(0.1), at(5), at(23.9), at(24), at(48)], now), 3);
  });

  it("ignores events from the future and bad dates", () => {
    assert.equal(countSince([at(-1), { id: 9, at: "nope", score: 0.1, clip_id: null, kind: "motion" }], now), 0);
  });
});

describe("scoreLabel", () => {
  it("shows a percentage of the picture", () => {
    assert.equal(scoreLabel(0.123), "12% of the picture");
    assert.equal(scoreLabel(0.001), "1% of the picture");
    assert.equal(scoreLabel(2), "100% of the picture");
  });
});

describe("clips", () => {
  const clip = "0c1d00c1-0000-4000-8000-0000000000c1";
  const withClip = (minutesAgo: number): CameraEvent => ({
    ...at(minutesAgo / 60),
    clip_id: clip,
  });

  it("builds the storage path from robot and clip", () => {
    assert.equal(clipPath("r1", clip), `r1/${clip}.mp4`);
  });

  it("plays a clip that is in storage", () => {
    assert.equal(clipState(withClip(30), new Set([`${clip}.mp4`]), now), "ready");
  });

  it("waits a little for a clip still recording or uploading", () => {
    assert.equal(clipState(withClip(0.5), new Set(), now), "coming");
    assert.equal(clipState(withClip(5), new Set(), now), "none");
  });

  it("has nothing to play for an event without a clip", () => {
    assert.equal(clipState(at(0), new Set([`${clip}.mp4`]), now), "none");
  });
});

describe("event kinds", () => {
  it("names covered and moved instead of a score", () => {
    assert.equal(eventLabel({ kind: "covered", score: 1 }), "Covered or very dark");
    assert.equal(eventLabel({ kind: "moved", score: 1 }), "Camera moved");
    assert.equal(eventLabel({ kind: "motion", score: 0.25 }), scoreLabel(0.25));
  });

  it("marks only covered and moved as tamper", () => {
    assert.equal(isTamper({ kind: "covered" }), true);
    assert.equal(isTamper({ kind: "moved" }), true);
    assert.equal(isTamper({ kind: "motion" }), false);
  });
});
