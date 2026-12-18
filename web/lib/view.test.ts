import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { autoProgress, autoReason } from "./auto.ts";
import { parseOperatorCommand, parseRobotMessage, type AutoSample } from "./protocol.ts";
import { SimPilot } from "./sim-pilot.ts";
import { metersText, viewTone } from "./view.ts";

const view = { eye: "test 1", use: "brake", heightCm: 18, costMs: 60, everyMs: 200, left: 8, center: 1.2, right: 0.4 };

describe("eyes", () => {
  it("reads what the phone sees; an app without a model sends nothing", () => {
    const message = parseRobotMessage({ t: "telemetry", ts: 1, view });
    assert.ok(message?.t === "telemetry");
    assert.deepEqual(message.view, view);
    assert.ok(!("view" in (parseRobotMessage({ t: "telemetry", ts: 1 }) ?? {})));
    const blind = parseRobotMessage({ t: "telemetry", ts: 1, view: { ...view, left: null, center: null, right: null } });
    assert.ok(blind?.t === "telemetry" && blind.view && blind.view.center === undefined);
    const odd = parseRobotMessage({ t: "telemetry", ts: 1, view: { ...view, use: "steer" } });
    assert.ok(odd?.t === "telemetry" && odd.view === undefined);
  });

  it("reads the settings", () => {
    assert.deepEqual(parseOperatorCommand({ t: "eye", use: "watch" }), { t: "eye", use: "watch" });
    assert.deepEqual(parseOperatorCommand({ t: "eye", heightCm: 18 }), { t: "eye", heightCm: 18 });
    assert.equal(parseOperatorCommand({ t: "eye" }), null);
    assert.equal(parseOperatorCommand({ t: "eye", use: "steer" }), null);
  });

  it("puts metres into words", () => {
    assert.deepEqual([0.4, 1.2, 5, undefined].map(viewTone), ["blocked", "near", "clear", "clear"]);
    assert.deepEqual([8, 1.25, undefined].map(metersText), ["8+ m", "1.3 m", "—"]);
  });

  it("says why he stands", () => {
    const sample: AutoSample = { mode: "auto", rev: 1, canResume: false, secondsLeft: 4, phase: "blocked" };
    assert.match(autoProgress(sample), /in front of him/);
    assert.match(autoProgress({ ...sample, phase: "blind" }), /see/);
    assert.match(autoReason("blocked") ?? "", /way/);
    assert.match(autoReason("blind") ?? "", /see/);
  });

  it("stops the simulated robot only with the brake on", () => {
    const pilot = new SimPilot();
    pilot.command({ t: "auto", action: "start", id: "a", n: 1, speed: 40, seconds: 20 }, 0);
    let wheels: { l: number; r: number } | null = null;
    const run = (from: number, to: number, ahead: number | null) => {
      for (let now = from; now <= to; now += 100) {
        pilot.command({ t: "watch" }, now);
        wheels = pilot.tick(now, undefined, ahead);
      }
      return wheels;
    };
    assert.deepEqual(run(100, 3000, null), { l: 40, r: 40 });
    assert.deepEqual(run(3100, 4000, 0.5), { l: 0, r: 0 });
    assert.equal(pilot.status.phase, "blocked");
    assert.deepEqual(run(4100, 5000, 8), { l: 40, r: 40 });
    run(5100, 26_000, 0.5);
    assert.equal(pilot.status.mode, "paused");
    assert.equal(pilot.status.reason, "blocked");
  });
});
