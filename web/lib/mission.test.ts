import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatKm, mission, routePercent } from "./mission.ts";

describe("mission", () => {
  it("is 3.9 km", () => {
    assert.equal(mission.totalKm, 3.9);
    assert.ok(mission.drivenKm >= 0 && mission.drivenKm <= mission.totalKm);
  });

  it("clamps the route meter", () => {
    assert.equal(routePercent(0, 3.9), 0);
    assert.equal(routePercent(3.9, 3.9), 100);
    assert.equal(routePercent(5, 3.9), 100);
    assert.equal(routePercent(-1, 3.9), 0);
    assert.equal(routePercent(1, 0), 0);
    assert.equal(routePercent(Number.NaN, 3.9), 0);
  });

  it("formats kilometres with one decimal, two under 1 km", () => {
    assert.equal(formatKm(0), "0.0");
    assert.equal(formatKm(0.03), "0.03");
    assert.equal(formatKm(0.999), "1.00");
    assert.equal(formatKm(1.25), "1.3");
    assert.equal(formatKm(-2), "0.0");
  });
});
