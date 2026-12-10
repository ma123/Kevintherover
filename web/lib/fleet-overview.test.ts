import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { groupFleet, motionByRobot, motionLine, type OverviewItem } from "./fleet-overview.ts";

const item = (id: string, overrides: Partial<OverviewItem> = {}): OverviewItem => ({
  id,
  name: id,
  mode: "robot",
  link: "offline",
  standby: false,
  ...overrides,
});

describe("groupFleet", () => {
  it("splits cameras from robots", () => {
    const { cameras, robots } = groupFleet([item("a", { mode: "camera" }), item("b"), item("c", { mode: "camera" })]);
    assert.deepEqual(cameras.map((x) => x.id), ["a", "c"]);
    assert.deepEqual(robots.map((x) => x.id), ["b"]);
  });

  it("puts live first, then connecting, standby and asleep, by name within each", () => {
    const { robots } = groupFleet([
      item("asleep"),
      item("standby", { standby: true }),
      item("zed", { link: "live" }),
      item("connecting", { link: "connecting" }),
      item("Alpha", { link: "live" }),
    ]);
    assert.deepEqual(robots.map((x) => x.id), ["Alpha", "zed", "connecting", "standby", "asleep"]);
  });

  it("does not reorder the list it was given", () => {
    const list = [item("b", { mode: "camera" }), item("a", { mode: "camera" })];
    groupFleet(list);
    assert.deepEqual(list.map((x) => x.id), ["b", "a"]);
  });
});

describe("motionByRobot", () => {
  const now = Date.parse("2026-12-10T15:00:00Z");
  const ago = (hours: number) => new Date(now - hours * 3_600_000).toISOString();

  it("counts the last 24 hours per camera and keeps the newest time", () => {
    const summary = motionByRobot(
      [
        { robot_id: "a", at: ago(5) },
        { robot_id: "a", at: ago(1) },
        { robot_id: "a", at: ago(30) },
        { robot_id: "b", at: ago(2) },
        { robot_id: "b", at: ago(-1) },
        { robot_id: "c", at: "nope" },
      ],
      now,
    );
    assert.deepEqual(summary.get("a"), { count: 2, lastAt: ago(1) });
    assert.deepEqual(summary.get("b"), { count: 1, lastAt: ago(2) });
    assert.equal(summary.has("c"), false);
  });
});

describe("motionLine", () => {
  it("reads naturally for none, one and many", () => {
    assert.equal(motionLine(undefined), "No motion in 24 h");
    assert.equal(motionLine({ count: 1, lastAt: null }), "1 motion in 24 h");
    assert.equal(motionLine({ count: 4, lastAt: null }), "4 motions in 24 h");
  });
});
