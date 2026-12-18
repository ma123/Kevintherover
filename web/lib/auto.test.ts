import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { autoReason, autoSpeed } from "./auto.ts";
import { parseOperatorCommand, parseRobotMessage } from "./protocol.ts";
import { SimPilot } from "./sim-pilot.ts";

describe("auto", () => {
  it("keeps the speed in the phone's limits", () => {
    assert.equal(autoSpeed(40), 40);
    assert.equal(autoSpeed(100), 60);
    assert.equal(autoSpeed(0), 10);
    assert.equal(autoSpeed(Number.NaN), 10);
  });

  it("explains every reason, also an unknown one", () => {
    assert.equal(autoReason("bump"), "He hit something.");
    assert.equal(autoReason("lava"), "Kevin stopped by himself.");
    assert.equal(autoReason("toString"), "Kevin stopped by himself.");
    assert.equal(autoReason(undefined), null);
  });

  it("reads the phone's state, alone and in telemetry", () => {
    const auto = { mode: "paused", rev: 4, reason: "link", id: "a", canResume: true, secondsLeft: 3 };
    assert.deepEqual(parseRobotMessage({ t: "auto", auto }), { t: "auto", auto });
    const telemetry = parseRobotMessage({ t: "telemetry", ts: 1, auto });
    assert.ok(telemetry?.t === "telemetry");
    assert.deepEqual(telemetry.auto, auto);
    assert.equal(parseRobotMessage({ t: "auto", auto: { mode: "turbo", rev: 1 } }), null);
    assert.ok(!("auto" in (parseRobotMessage({ t: "telemetry", ts: 1 }) ?? {})));
  });

  it("reads the commands", () => {
    assert.deepEqual(parseOperatorCommand({ t: "stop", soft: true }), { t: "stop", soft: true });
    assert.deepEqual(parseOperatorCommand({ t: "auto", action: "pause", id: "a", n: 3 }), {
      t: "auto",
      action: "pause",
      id: "a",
      n: 3,
    });
    assert.equal(parseOperatorCommand({ t: "auto", action: "start", id: "a", n: 3 }), null);
    assert.equal(parseOperatorCommand({ t: "auto", action: "start", id: "a", speed: 40, seconds: 5 }), null);
  });
});

describe("simulator pilot", () => {
  const start = { t: "auto", action: "start", id: "a", n: 1, speed: 40, seconds: 5 } as const;
  function run(pilot: SimPilot, from: number, to: number, watch = true) {
    let speed: number | null = null;
    for (let now = from; now <= to; now += 100) {
      if (watch) pilot.command({ t: "watch" }, now);
      speed = pilot.tick(now)?.l ?? null;
    }
    return speed;
  }

  it("counts down, drives, and ends", () => {
    const pilot = new SimPilot();
    pilot.command(start, 0);
    assert.equal(run(pilot, 100, 1900), 0);
    assert.equal(run(pilot, 2000, 6900), 40);
    assert.equal(run(pilot, 7000, 7200), null);
    assert.equal(pilot.status.reason, "done");
  });

  it("pauses without mission control and goes on only when asked", () => {
    const pilot = new SimPilot();
    pilot.command(start, 0);
    run(pilot, 100, 3000);
    assert.equal(run(pilot, 3100, 5200, false), null);
    assert.equal(pilot.status.reason, "link");
    assert.equal(run(pilot, 5300, 9000), null);
    pilot.command({ t: "auto", action: "resume", id: "b", n: 2 }, 9000);
    assert.equal(run(pilot, 9100, 11500), 40);
  });

  it("letting go keeps Auto, a touch takes over, a stop ends it", () => {
    const pilot = new SimPilot();
    pilot.command(start, 0);
    pilot.command({ t: "stop", soft: true }, 100);
    assert.equal(pilot.status.mode, "auto");
    pilot.command({ t: "drive", l: 20, r: 20 }, 200);
    assert.equal(pilot.status.mode, "manual");
    assert.equal(pilot.status.canResume, true);
    pilot.command({ t: "stop" }, 300);
    assert.equal(pilot.status.canResume, false);
    // The repeat of the first request must not start him again.
    pilot.command(start, 400);
    assert.equal(pilot.status.mode, "manual");
  });
});
