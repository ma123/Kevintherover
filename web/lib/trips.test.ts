import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  trackSpeedsKmh,
  bestDistance,
  isIdleTrip,
  tripTotals,
  duration,
  km,
  kmhFromMps,
  linkDropsOf,
  missionPercent,
  normalizeNote,
  normalizeTripId,
  routeOf,
  seriesOf,
  volts,
} from "./trips.ts";

describe("trips", () => {
  it("formats distance, speed, time, and voltage", () => {
    assert.equal(km(1234.5), "1.23 km");
    assert.equal(km(-5), "0.00 km");
    assert.equal(kmhFromMps(1), "3.6 km/h");
    assert.equal(duration(45), "45 s");
    assert.equal(duration(723), "12 min 03 s");
    assert.equal(duration(3900), "1 h 05 min");
    assert.equal(volts(7420), "7.42 V");
    assert.equal(volts(null), "–");
  });

  it("measures progress toward the 3.9 km mission", () => {
    assert.equal(missionPercent(0), 0);
    assert.equal(missionPercent(1950), 50);
    assert.equal(missionPercent(9999), 100);
    assert.equal(missionPercent(Number.NaN), 0);
    assert.equal(bestDistance([{ distance_m: 120 }, { distance_m: 840.2 }, { distance_m: 3 }]), 840.2);
    assert.equal(bestDistance([]), 0);
  });

  it("builds the route and skips seconds without a position", () => {
    assert.deepEqual(
      routeOf([
        { lat: 48, lon: 17 },
        { lat: null, lon: null },
        { lat: 48.1, lon: 17.1 },
      ]),
      [
        [48, 17],
        [48.1, 17.1],
      ],
    );
  });

  it("puts link drops at the last known position", () => {
    const drops = linkDropsOf([
      { ts: "2026-12-07T10:00:00Z", lat: 48, lon: 17, link_live: true },
      { ts: "2026-12-07T10:00:01Z", lat: null, lon: null, link_live: false },
      { ts: "2026-12-07T10:00:02Z", lat: 48.1, lon: 17.1, link_live: false },
      { ts: "2026-12-07T10:00:03Z", lat: 48.2, lon: 17.2, link_live: true },
      { ts: "2026-12-07T10:00:04Z", lat: 48.3, lon: 17.3, link_live: false },
    ]);
    assert.deepEqual(drops, [
      { ts: "2026-12-07T10:00:01Z", lat: 48, lon: 17 },
      { ts: "2026-12-07T10:00:04Z", lat: 48.3, lon: 17.3 },
    ]);
  });

  it("thins long series but keeps the dips", () => {
    const points = Array.from({ length: 5000 }, (_, i) => ({ ts: new Date(Date.UTC(2026, 11, 7, 10, 0, i)).toISOString() }));
    const values = points.map((_, i) => (i === 2345 ? 5000 : 7400));
    const series = seriesOf(points, (i) => values[i] ?? null, 600);
    assert.ok(series.length <= 620, `got ${series.length}`);
    assert.ok(series.some((point) => point.v === 5000), "the dip was lost");
    assert.equal(series[0]?.t, 0);
    for (let i = 1; i < series.length; i += 1) assert.ok(series[i]!.t >= series[i - 1]!.t);
    assert.deepEqual(seriesOf(points.slice(0, 3), (i) => (i === 1 ? null : i)), [
      { t: 0, v: 0 },
      { t: 2, v: 2 },
    ]);
  });

  it("cleans notes and trip ids", () => {
    assert.equal(normalizeNote("  First field test "), "First field test");
    assert.equal(normalizeNote("   "), null);
    assert.throws(() => normalizeNote("a".repeat(501)));
    assert.throws(() => normalizeNote("bad\u0007bell"));
    assert.equal(normalizeTripId(" D1111111-1111-4111-8111-111111111111 "), "d1111111-1111-4111-8111-111111111111");
    assert.equal(normalizeTripId("nope"), null);
  });
});

describe("trip totals", () => {
  it("adds up distance and time, and spots stand-still trips", () => {
    const trips = [
      { distance_m: 20, duration_s: 245, moving_s: 19 },
      { distance_m: 0, duration_s: 249, moving_s: 0 },
    ];
    assert.deepEqual(tripTotals(trips), { count: 2, distanceM: 20, durationS: 494, movingS: 19 });
    assert.deepEqual(tripTotals([]), { count: 0, distanceM: 0, durationS: 0, movingS: 0 });
    assert.equal(isIdleTrip({ distance_m: 0 }), true);
    assert.equal(isIdleTrip({ distance_m: 4.9 }), true);
    assert.equal(isIdleTrip({ distance_m: 20 }), false);
    assert.equal(isIdleTrip({ distance_m: Number.NaN }), true);
  });
});

describe("trackSpeedsKmh", () => {
  const metre = 1 / 111_195;
  const at = (second: number, northM: number, accuracy: number | null = 5) => ({
    ts: new Date(1_000_000 + second * 1000).toISOString(),
    lat: 48 + northM * metre,
    lon: 17,
    accuracy_m: accuracy,
  });

  it("averages the track over 5 s, skipping wander, jumps and poor fixes", () => {
    const speeds = trackSpeedsKmh([
      at(0, 0),
      at(1, 1), // under 3 m: wander, no value
      at(5, 5.5), // 5.5 m in 5 s
      at(6, 45), // 39.5 m in 1 s: a jump, skipped
      at(7, 30, 60), // too inaccurate
      { ts: new Date(1_008_000).toISOString(), lat: null, lon: null, accuracy_m: null },
      at(10, 15.5), // 10 m in 5 s
    ]);
    assert.equal(speeds[0], 0);
    assert.equal(speeds[1], null);
    assert.ok(Math.abs(speeds[2]! - 5.5 * 0.72) < 0.05);
    assert.equal(speeds[3], null);
    assert.equal(speeds[4], null);
    assert.equal(speeds[5], null);
    assert.ok(Math.abs(speeds[6]! - 7.2) < 0.05);
  });

  it("does not let one quick hop read as a high speed", () => {
    const hop = { ts: new Date(1_000_500).toISOString(), lat: 48 + 3.75 * metre, lon: 17, accuracy_m: 5 };
    const speeds = trackSpeedsKmh([at(0, 0), hop]);
    // 3.75 m over at least 5 s: 2.7 km/h, not 27.
    assert.ok(Math.abs(speeds[1]! - 2.7) < 0.05);
  });
});
