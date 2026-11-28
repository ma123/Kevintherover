import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { metersBetween, SIM_START, stepPose } from "./sim-motion.ts";

describe("stepPose", () => {
  it("moves north when both wheels match and the nose points north", () => {
    const next = stepPose({ ...SIM_START, headingDeg: 0 }, 100, 100, 1);
    assert.ok(next.lat > SIM_START.lat);
    assert.ok(Math.abs(next.lon - SIM_START.lon) < 0.00001);
  });

  it("yaws right when the left wheel is faster", () => {
    const next = stepPose({ ...SIM_START, headingDeg: 0 }, 100, 0, 0.2);
    assert.ok(next.headingDeg > 0);
  });
});

describe("metersBetween", () => {
  it("is near zero for the same point", () => {
    assert.ok(metersBetween(SIM_START, SIM_START) < 0.01);
  });
});
