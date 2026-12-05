import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { TelemetryMessage } from "./protocol.ts";
import {
  clampSpeedLimit,
  compassPoint,
  extraReadings,
  formatUptime,
  kmh,
  lossTone,
  motorTone,
  phoneBatteryTone,
  rttTone,
  telemetryGroups,
  trailMeters,
} from "./telemetry-view.ts";

const full: TelemetryMessage = {
  t: "telemetry",
  ts: 1,
  gps: { lat: 48.71, lon: 21.25, alt: 210, acc: 4, speed: 1, bearing: 60, sats: 9, fix: true },
  motion: { heading: 58, pitch: 4, roll: -2, bump: false, flipped: false },
  phone: { battery: 72, charging: false, batteryTempC: 38, thermal: "none" },
  net: { type: "LTE", signalDbm: -97, level: 3, operator: "O2 SK" },
  env: { lux: 1240, pressureHpa: 998 },
  board: { ble: "connected", rssi: -60, profile: "hm10", motorMv: 10_200, nearby: [] },
  media: { cam: "back", quality: "full", mic: false, rttMs: 90, bitrateKbps: 900, fps: 24, width: 1280, height: 720, lossPct: 6 },
  uptimeS: 3725,
};

describe("telemetry view", () => {
  it("formats speed, heading, and uptime for people", () => {
    assert.equal(kmh(1), "3.6");
    assert.equal(kmh(-2), "0.0");
    assert.equal(compassPoint(58), "NE");
    assert.equal(compassPoint(359), "N");
    assert.equal(compassPoint(-90), "W");
    assert.equal(formatUptime(45), "45 s");
    assert.equal(formatUptime(720), "12 min");
    assert.equal(formatUptime(3725), "1 h 02 min");
  });

  it("flags readings that need attention", () => {
    assert.equal(motorTone(11_400), "ok");
    assert.equal(motorTone(10_200), "warn");
    assert.equal(motorTone(9_500), "bad");
    assert.equal(motorTone(0), "ok");
    assert.equal(phoneBatteryTone(15, false), "warn");
    assert.equal(phoneBatteryTone(8, false), "bad");
    assert.equal(phoneBatteryTone(8, true), "ok");
    assert.equal(rttTone(84), "ok");
    assert.equal(rttTone(300), "warn");
    assert.equal(rttTone(900), "bad");
    assert.equal(lossTone(2), "ok");
    assert.equal(lossTone(6), "warn");
    assert.equal(lossTone(20), "bad");
  });

  it("groups a full sample and prefers our ping", () => {
    const groups = telemetryGroups(full, 84);
    assert.deepEqual(groups.map((g) => g.title), ["Power", "Link", "Motion"]);
    const flat = Object.fromEntries(groups.flatMap((g) => g.rows).map((r) => [r.label, r]));
    assert.equal(flat["Round trip"]?.value, "84 ms");
    assert.equal(flat["Motor pack"]?.tone, "warn");
    assert.equal(flat["Packet loss"]?.tone, "warn");
    assert.equal(flat.Speed?.value, "3.6 km/h");
    assert.equal(flat.Heading?.value, "58° NE");
    const extra = Object.fromEntries(extraReadings(full).map((r) => [r.label, r.value]));
    assert.equal(extra.Uptime, "1 h 02 min");
  });

  it("shows dashes, not zeros, when nothing has arrived", () => {
    const rows = telemetryGroups(null, null).flatMap((g) => g.rows);
    assert.ok(rows.every((r) => r.value === "—" && r.tone === "ok"));
  });

  it("measures a trail and keeps the speed limit sane", () => {
    const flat = () => 10;
    assert.equal(trailMeters([], flat), 0);
    assert.equal(trailMeters([[0, 0], [0, 1], [0, 2]], flat), 20);
    assert.equal(clampSpeedLimit("37"), 35);
    assert.equal(clampSpeedLimit(0), 10);
    assert.equal(clampSpeedLimit(250), 100);
    assert.equal(clampSpeedLimit("junk"), 50);
    assert.equal(clampSpeedLimit(null, 40), 40);
  });
});
