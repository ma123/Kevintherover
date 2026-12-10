import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  clampDrive,
  isRobotMode,
  parseOperatorCommand,
  parsePowerCommand,
  parseRobotMessage,
  parseSignal,
  readRobotPresence,
  robotChannelTopic,
} from "./protocol.ts";

const SESSION = "6b1e0b3a-1c2d-4e5f-8a9b-0c1d2e3f4a5b";

describe("parseSignal", () => {
  it("accepts an offer and a candidate", () => {
    assert.deepEqual(parseSignal({ type: "offer", session: SESSION, sdp: "v=0" }), {
      type: "offer",
      session: SESSION,
      sdp: "v=0",
    });
    assert.deepEqual(
      parseSignal({
        type: "candidate",
        session: SESSION,
        from: "robot",
        candidate: "candidate:1",
        sdpMid: "0",
        sdpMLineIndex: 0,
      }),
      {
        type: "candidate",
        session: SESSION,
        from: "robot",
        candidate: "candidate:1",
        sdpMid: "0",
        sdpMLineIndex: 0,
      },
    );
  });

  it("reads takeover offers and busy byes", () => {
    assert.deepEqual(parseSignal({ type: "offer", session: SESSION, sdp: "v=0", takeover: true }), {
      type: "offer",
      session: SESSION,
      sdp: "v=0",
      takeover: true,
    });
    assert.deepEqual(parseSignal({ type: "offer", session: SESSION, sdp: "v=0", takeover: "yes" }), {
      type: "offer",
      session: SESSION,
      sdp: "v=0",
    });
    assert.deepEqual(parseSignal({ type: "bye", session: SESSION, reason: "busy" }), {
      type: "bye",
      session: SESSION,
      reason: "busy",
    });
    assert.deepEqual(parseSignal({ type: "bye", session: SESSION, reason: "nope" }), {
      type: "bye",
      session: SESSION,
    });
  });

  it("rejects a session that is not a uuid", () => {
    assert.equal(parseSignal({ type: "bye", session: "nope" }), null);
    assert.equal(parseSignal({ type: "offer", session: SESSION }), null);
  });
});

describe("parseOperatorCommand", () => {
  it("clamps drive and keeps the other commands", () => {
    assert.deepEqual(parseOperatorCommand({ t: "drive", l: 140, r: -3.2 }), {
      t: "drive",
      l: 100,
      r: -3,
    });
    assert.deepEqual(parseOperatorCommand({ t: "quality", level: "thumb" }), {
      t: "quality",
      level: "thumb",
    });
    assert.equal(parseOperatorCommand({ t: "cam", facing: "side" }), null);
    assert.deepEqual(parseOperatorCommand({ t: "board", id: "aa:bb:cc:dd:ee:0f" }), { t: "board", id: "AA:BB:CC:DD:EE:0F" });
    assert.equal(parseOperatorCommand({ t: "board", id: "nope" }), null);
    assert.deepEqual(parseOperatorCommand({ t: "board_search" }), { t: "board_search" });
    assert.deepEqual(parseOperatorCommand({ t: "board_release" }), { t: "board_release" });
    assert.equal(clampDrive(Number.NaN), 0);
  });

  it("reads the lamp", () => {
    assert.deepEqual(parseOperatorCommand({ t: "torch", on: true }), { t: "torch", on: true });
    assert.deepEqual(parseOperatorCommand({ t: "torch", on: false }), { t: "torch", on: false });
    assert.equal(parseOperatorCommand({ t: "torch", on: "yes" }), null);
    assert.equal(parseOperatorCommand({ t: "torch" }), null);
  });
});

describe("parseRobotMessage", () => {
  it("keeps a telemetry sample and drops a broken group", () => {
    const message = parseRobotMessage({
      t: "telemetry",
      ts: 10,
      gps: { lat: 48.3, lon: 17.5, alt: 1, acc: 2, speed: 0, bearing: 20, sats: 8, fix: true },
      phone: { battery: "full" },
      uptimeS: 4,
    });
    assert.equal(message?.t, "telemetry");
    if (message?.t !== "telemetry") return;
    assert.equal(message.gps?.lat, 48.3);
    assert.equal(message.phone, undefined);
    assert.equal(message.uptimeS, 4);
  });

  it("reads the nearby Bluetooth list and drops bad entries", () => {
    const message = parseRobotMessage({
      t: "telemetry",
      ts: 1,
      uptimeS: 1,
      board: {
        ble: "scanning",
        rssi: 0,
        profile: "something-new",
        motorMv: 0,
        nearby: [
          { id: "AA:BB:CC:DD:EE:01", name: "VEXLE2", rssi: -58, known: true },
          { id: "AA:BB:CC:DD:EE:02", rssi: -80, known: false },
          { id: "not-an-address", name: "x", rssi: -50, known: false },
          { id: "AA:BB:CC:DD:EE:03", name: "no rssi", known: false },
        ],
      },
    });
    if (message?.t !== "telemetry") return assert.fail("not telemetry");
    assert.equal(message.board?.profile, "uart");
    assert.deepEqual(message.board?.nearby, [
      { id: "AA:BB:CC:DD:EE:01", name: "VEXLE2", rssi: -58, known: true },
      { id: "AA:BB:CC:DD:EE:02", name: null, rssi: -80, known: false },
    ]);
    assert.equal(
      parseRobotMessage({ t: "telemetry", ts: 1, uptimeS: 1, board: { ble: "connected", rssi: -60, profile: "uart", motorMv: 3900, name: "VEXLE2" } })?.t,
      "telemetry",
    );
  });

  it("reads the connected board's address and the released flag", () => {
    const message = parseRobotMessage({
      t: "telemetry",
      ts: 1,
      board: { ble: "connected", rssi: -60, profile: "hm10", motorMv: 7400, name: "HMSoft", id: "AA:BB:CC:DD:EE:0F", nearby: [] },
    });
    if (message?.t !== "telemetry") return assert.fail("not telemetry");
    assert.equal(message.board?.id, "AA:BB:CC:DD:EE:0F");
    assert.equal(message.board?.manual, undefined);
    const released = parseRobotMessage({
      t: "telemetry",
      ts: 1,
      board: { ble: "scanning", rssi: 0, profile: "hm10", motorMv: 0, id: "AA:BB:CC:DD:EE:0F", manual: true, nearby: [] },
    });
    if (released?.t !== "telemetry") return assert.fail("not telemetry");
    assert.equal(released.board?.id, undefined, "no address without a connection");
    assert.equal(released.board?.manual, true);
  });

  it("reads the unusable-device event", () => {
    assert.deepEqual(parseRobotMessage({ t: "event", kind: "ble_unusable" }), { t: "event", kind: "ble_unusable" });
  });

  it("reads the lamp in media, and leaves it out for a phone without a flash", () => {
    const media = { cam: "back", quality: "full", mic: true, rttMs: 20, bitrateKbps: 900, fps: 24, width: 1280, height: 720, lossPct: 0 };
    const lit = parseRobotMessage({ t: "telemetry", ts: 1, media: { ...media, torch: true }, uptimeS: 1 });
    assert.equal(lit?.t === "telemetry" ? lit.media?.torch : "missing", true);
    const plain = parseRobotMessage({ t: "telemetry", ts: 1, media, uptimeS: 1 });
    assert.equal(plain?.t === "telemetry" ? plain.media && "torch" in plain.media : "missing", false);
  });

  it("reads events and pongs", () => {
    assert.deepEqual(parseRobotMessage({ t: "event", kind: "bump" }), {
      t: "event",
      kind: "bump",
    });
    assert.equal(parseRobotMessage({ t: "pong" }), null);
  });
});

describe("robotChannelTopic", () => {
  it("prefixes the id", () => {
    assert.equal(robotChannelTopic(SESSION), `robot:${SESSION}`);
  });
});

describe("power", () => {
  it("parses power commands and rejects anything else", () => {
    assert.deepEqual(parsePowerCommand({ type: "wake" }), { type: "wake" });
    assert.deepEqual(parsePowerCommand({ type: "standby" }), { type: "standby" });
    assert.deepEqual(parsePowerCommand({ type: "off" }), { type: "off" });
    assert.equal(parsePowerCommand({ type: "reboot" }), null);
    assert.equal(parsePowerCommand("wake"), null);
  });

  it("reads robot presence with and without power", () => {
    assert.deepEqual(readRobotPresence({}), { online: false, standby: false });
    assert.deepEqual(readRobotPresence({ "operator:1": [{ role: "operator" }] }), {
      online: false,
      standby: false,
    });
    // An older app sends no power: it is awake.
    assert.deepEqual(readRobotPresence({ "robot:1": [{ role: "robot", appVersion: "1" }] }), {
      online: true,
      standby: false,
    });
    assert.deepEqual(
      readRobotPresence({ "robot:1": [{ role: "robot", appVersion: "1", power: "standby" }] }),
      { online: true, standby: true },
    );
    // A stale standby entry next to an awake one: awake wins.
    assert.deepEqual(
      readRobotPresence({
        "robot:1": [{ role: "robot", power: "standby" }],
        "robot:2": [{ role: "robot", power: "awake" }],
      }),
      { online: true, standby: false },
    );
  });
});

describe("isRobotMode", () => {
  it("knows the two modes and nothing else", () => {
    assert.equal(isRobotMode("robot"), true);
    assert.equal(isRobotMode("camera"), true);
    assert.equal(isRobotMode("Camera"), false);
    assert.equal(isRobotMode(""), false);
    assert.equal(isRobotMode(null), false);
  });
});
