import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { autoProgress } from "./auto.ts";
import { parseOperatorCommand, parseRobotMessage, type AutoSample } from "./protocol.ts";
import { routeMeters, routeProblem, routeWire } from "./route.ts";
import { metersBetween, SIM_START, stepPose } from "./sim-motion.ts";
import { SimPilot } from "./sim-pilot.ts";

const home = { lat: 48.32, lon: 17.55 };
const at = (east: number, north: number) => ({
  lat: home.lat + north / 111_320,
  lon: home.lon + east / (111_320 * Math.cos((home.lat * Math.PI) / 180)),
});
const gps = { ...home, acc: 4, fix: true };

describe("route planning", () => {
  it("measures and allows a normal route", () => {
    const points = [at(30, 0), at(30, 40)];
    assert.ok(Math.abs(routeMeters(home, points) - 70) < 0.1);
    assert.equal(routeProblem(gps, points), null);
  });

  it("says what is wrong", () => {
    assert.match(routeProblem(gps, []) ?? "", /Tap the map/);
    assert.match(routeProblem({ ...gps, fix: false }, [at(10, 0)]) ?? "", /GPS fix/);
    assert.match(routeProblem(null, [at(10, 0)]) ?? "", /GPS fix/);
    assert.match(routeProblem({ ...gps, acc: 20 }, [at(10, 0)]) ?? "", /20 m/);
    assert.match(routeProblem(gps, [at(150, 0)]) ?? "", /Point 1 is 150 m/);
    assert.match(routeProblem(gps, [at(10, 0), at(10, 120)]) ?? "", /Points 1 and 2/);
    assert.match(routeProblem(gps, [at(90, 0), at(0, 0), at(90, 0), at(0, 0)]) ?? "", /360 m/);
  });

  it("goes over the wire, in one packet", () => {
    const route = routeWire(Array.from({ length: 20 }, (_, i) => at(i * 3.3333, -i)));
    const text = JSON.stringify({ t: "auto", action: "start", id: crypto.randomUUID(), n: 9999, speed: 40, route });
    assert.ok(text.length < 1000, String(text.length));
    assert.deepEqual(parseOperatorCommand(JSON.parse(text)), JSON.parse(text));
  });

  it("refuses a bad route instead of driving straight", () => {
    for (const route of [[], null, [[1]], [[91, 0]], [["1", 2]], Array(21).fill([48, 17])]) {
      assert.equal(
        parseOperatorCommand({ t: "auto", action: "start", id: "a", n: 1, speed: 40, seconds: 5, route }),
        null,
      );
    }
  });

  it("reads the phone's progress; an older app has no routes", () => {
    const base = { mode: "auto", rev: 1, canResume: false, secondsLeft: 0 };
    const full = { ...base, routes: true, points: 4, point: 2, metersLeft: 38, phase: "gps", north: true };
    const message = parseRobotMessage({ t: "auto", auto: full });
    assert.ok(message?.t === "auto");
    assert.deepEqual(message.auto, full);
    const old = parseRobotMessage({ t: "auto", auto: base });
    assert.ok(old?.t === "auto" && !old.auto.routes);
  });

  it("says what he is doing", () => {
    const sample: AutoSample = { mode: "auto", rev: 1, canResume: false, secondsLeft: 0, points: 4, point: 2, metersLeft: 38 };
    assert.equal(autoProgress(sample), "Driving to point 2 of 4 · 38 m left.");
    assert.match(autoProgress({ ...sample, phase: "gps" }), /waits/);
    assert.match(autoProgress({ ...sample, phase: "north" }), /north/);
  });
});

describe("simulated route", () => {
  it("drives through the points and stops at the last", () => {
    const pilot = new SimPilot();
    let pose = { ...SIM_START };
    const point = (east: number, north: number) => ({
      lat: pose.lat + north / 111_320,
      lon: pose.lon + east / (111_320 * Math.cos((pose.lat * Math.PI) / 180)),
    });
    const points = [point(0, -20), point(20, -20)];
    const end = points[1]!;
    pilot.command({ t: "auto", action: "start", id: "a", n: 1, speed: 40, route: routeWire(points) }, 0, pose);
    let seen = 0;
    for (let now = 100; now < 200_000 && (now < 200 || pilot.status.mode === "auto"); now += 100) {
      pilot.command({ t: "watch" }, now, pose);
      const wheels = pilot.tick(now, pose);
      if (wheels) pose = stepPose(pose, wheels.l, wheels.r, 0.1);
      seen = Math.max(seen, pilot.status.point ?? 0);
    }
    assert.equal(pilot.status.reason, "arrived");
    assert.equal(seen, 2);
    assert.ok(metersBetween(pose, end) < 4);
  });
});
