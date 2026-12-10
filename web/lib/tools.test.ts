import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  arrivalEstimate,
  batteryRuntime,
  blindDistance,
  checkDrivers,
  dataUsage,
  evaluateBuild,
  fuseFor,
  guessBuckets,
  parseGuessKm,
  partsTotal,
  phoneCheck,
  planFor,
  voltageDivider,
  wheelSpeed,
  wireFor,
} from "./tools/calc.ts";
import { toolBySlug, tools } from "./tools/index.ts";

const close = (actual: number, expected: number, tolerance = 0.01) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not ${expected}`);

describe("battery runtime", () => {
  it("divides usable capacity by the total current", () => {
    const result = batteryRuntime({
      capacityMah: 2000,
      motors: 4,
      currentPerMotorA: 0.25,
      electronicsMa: 0,
      usable: 0.8,
      speedKmh: 2,
    });
    close(result.totalA, 1);
    close(result.minutes, 96);
    close(result.rangeKm, 3.2);
    close(result.crossingShare, 3.2 / 3.9);
  });

  it("survives empty and silly input", () => {
    const result = batteryRuntime({ capacityMah: NaN, motors: -3, currentPerMotorA: 0, speedKmh: 1, electronicsMa: 0 });
    assert.equal(result.minutes, 0);
    assert.equal(result.rangeKm, 0);
  });
});

describe("wheel speed", () => {
  it("turns diameter and rpm into km/h", () => {
    const result = wheelSpeed({ diameterMm: 65, rpm: 200, loadFactor: 1 });
    close(result.kmh, 2.45, 0.01);
    close(result.crossingMinutes, 95.5, 0.5);
  });

  it("never divides by zero", () => {
    assert.equal(wheelSpeed({ diameterMm: 0, rpm: 200 }).crossingMinutes, Infinity);
  });
});

describe("blind distance", () => {
  it("adds video delay, reaction, and the stop's trip back", () => {
    const result = blindDistance({ speedKmh: 3.6, videoMs: 400, reactionMs: 250, controlMs: 100 });
    close(result.unseenM, 0.4);
    close(result.totalM, 0.75);
    assert.equal(result.totalMs, 750);
  });
});

describe("voltage divider", () => {
  it("matches Kevin's 30k / 10k divider", () => {
    const result = voltageDivider({ rTopOhm: 30000, rBottomOhm: 10000, maxPackV: 8.4 });
    close(result.ratio, 0.25);
    close(result.pinAtMaxMv, 2100);
    assert.equal(result.safe, true);
    close(result.maxReadableV, 20);
    close(result.mvPerStep, 19.55, 0.01);
  });

  it("flags a divider that would put more than the reference on the pin", () => {
    assert.equal(voltageDivider({ rTopOhm: 10000, rBottomOhm: 10000, maxPackV: 12 }).safe, false);
    assert.equal(voltageDivider({ rTopOhm: 0, rBottomOhm: 0, maxPackV: 12 }).safe, false);
  });
});

describe("drivers, fuses, wire", () => {
  it("accepts an L9110S for TT motors and rejects it above 12 V", () => {
    const ok = checkDrivers({ motors: 4, motorsPerChannel: 1, runningA: 0.25, stallA: 1.2, packV: 7.4 });
    const l9110 = ok.find((item) => item.driver.id === "l9110s")!;
    assert.equal(l9110.ok, true);
    assert.equal(l9110.boards, 2);
    const high = checkDrivers({ motors: 2, motorsPerChannel: 1, runningA: 0.25, stallA: 1, packV: 14.8 });
    assert.equal(high.find((item) => item.driver.id === "l9110s")!.ok, false);
  });

  it("counts motors in parallel against one channel", () => {
    const result = checkDrivers({ motors: 4, motorsPerChannel: 2, runningA: 0.5, stallA: 2, packV: 7.4 });
    const l9110 = result.find((item) => item.driver.id === "l9110s")!;
    assert.equal(l9110.ok, false);
    assert.equal(l9110.boards, 1);
  });

  it("picks the next fuse and a wire that survives it", () => {
    assert.equal(fuseFor(1), 2);
    assert.equal(fuseFor(4), 5);
    assert.equal(fuseFor(0), 1);
    assert.equal(wireFor(5).awg, 20);
    assert.equal(wireFor(7.5).awg, 16);
  });
});

describe("data usage", () => {
  it("adds video, audio, and telemetry with overhead", () => {
    const result = dataUsage({ videoKbps: 150, secondCamera: false, audio: true, minutes: 60, overhead: 0 });
    assert.equal(result.kbps, 184);
    close(result.megabytes, 82.8);
  });

  it("suggests a plan with a margin", () => {
    assert.equal(planFor(400), 1);
    assert.equal(planFor(1200), 3);
    assert.equal(planFor(1e9), null);
  });
});

describe("phone check", () => {
  it("passes a healthy phone for both jobs", () => {
    const result = phoneCheck({ android: 10, camera: "fine", microphone: true, bluetooth: true, battery: "good" });
    assert.equal(result.camera.ok, true);
    assert.equal(result.robot.ok, true);
  });

  it("keeps a weak battery or no Bluetooth off the robot but on the shelf", () => {
    const result = phoneCheck({ android: 9, camera: "scratched", microphone: true, bluetooth: false, battery: "weak" });
    assert.equal(result.camera.ok, true);
    assert.equal(result.robot.ok, false);
    assert.equal(result.robot.reasons.length, 2);
  });

  it("refuses an old Android and a swollen battery", () => {
    const result = phoneCheck({ android: 7, camera: "fine", microphone: true, bluetooth: true, battery: "swollen" });
    assert.equal(result.camera.ok, false);
    assert.equal(result.robot.ok, false);
  });
});

describe("parts", () => {
  it("multiplies quantity by price", () => {
    assert.equal(partsTotal([{ qty: 4, eur: 2.5 }, { qty: 1, eur: 6 }, { qty: -1, eur: 5 }]), 16);
  });
});

describe("arrival", () => {
  const from = new Date("2027-04-01T00:00:00Z");

  it("counts driving days and converts them to weeks", () => {
    const result = arrivalEstimate({ drivenKm: 0.9, totalKm: 3.9, kmPerDay: 0.5, daysPerWeek: 2, from });
    assert.equal(result.drivingDays, 6);
    assert.equal(result.weeks, 3);
    assert.equal(result.arrival?.toISOString(), "2027-04-22T00:00:00.000Z");
  });

  it("has no date without a pace, and today when the route is done", () => {
    assert.equal(arrivalEstimate({ drivenKm: 0, kmPerDay: 0, daysPerWeek: 3, from }).arrival, null);
    assert.equal(arrivalEstimate({ drivenKm: 4, kmPerDay: 1, daysPerWeek: 3, from }).weeks, 0);
  });
});

describe("breakdown guesses", () => {
  it("accepts tenths of a kilometre on the route only", () => {
    assert.equal(parseGuessKm("1.2"), 1.2);
    assert.equal(parseGuessKm(0), 0);
    assert.equal(parseGuessKm(3.9), 3.9);
    assert.equal(parseGuessKm(4), null);
    assert.equal(parseGuessKm(1.25), null);
    assert.equal(parseGuessKm("abc"), null);
    assert.equal(parseGuessKm(-0.1), null);
  });

  it("puts guesses into half-kilometre buckets", () => {
    const buckets = guessBuckets([0, 0.4, 0.5, 3.9, 3.5, 9]);
    assert.equal(buckets.length, 8);
    assert.deepEqual(
      buckets.map((bucket) => bucket.count),
      [2, 1, 0, 0, 0, 0, 0, 2],
    );
  });
});

describe("build configurator", () => {
  it("gives a speed, a range, and a fuse for a TT build", () => {
    const result = evaluateBuild({ motorId: "tt", packId: "li2s", wheelId: "tt65", driverId: "l9110s", motors: 4 });
    assert.ok(result.kmh > 1 && result.kmh < 5, String(result.kmh));
    assert.ok(result.rangeKm > 0);
    assert.ok(result.eur > 30);
    assert.equal(result.driverCheck.boards, 2);
  });

  it("warns about toy wheels and a driver that cannot take the pack", () => {
    const result = evaluateBuild({ motorId: "ga37", packId: "li3s", wheelId: "toy", driverId: "l9110s", motors: 4 });
    assert.ok(result.warnings.some((line) => line.includes("floors")));
    assert.equal(result.driverCheck.ok, false);
  });
});

describe("tool registry", () => {
  it("has twenty-two tools with unique slugs and SEO-sized descriptions", () => {
    assert.equal(tools.length, 22);
    assert.equal(new Set(tools.map((tool) => tool.slug)).size, 22);
    for (const tool of tools) {
      assert.match(tool.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      assert.ok(tool.description.length >= 80 && tool.description.length <= 200, tool.slug);
      assert.equal(toolBySlug(tool.slug), tool);
    }
  });
});

describe("tool links", () => {
  it("only links to articles that exist", async () => {
    const { articleBySlug } = await import("./articles/index.ts");
    for (const tool of tools) {
      for (const slug of tool.related) assert.ok(articleBySlug(slug), `${tool.slug} → ${slug}`);
    }
  });
});
