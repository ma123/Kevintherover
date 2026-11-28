import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { commandFromInput, mixTank, nextBackoffMs, stickFromPad } from "./drive.ts";

const idle = {
  forward: false,
  back: false,
  left: false,
  right: false,
  boost: false,
  stick: null,
  limitPct: 50,
  suppressed: false,
};

describe("mixTank", () => {
  it("turns right by speeding the left wheel", () => {
    assert.deepEqual(mixTank(1, 1, 1), { l: 100, r: 0 });
    assert.deepEqual(mixTank(0, -1, 1), { l: -100, r: 100 });
  });
});

describe("commandFromInput", () => {
  it("scales the keyboard by the speed limit and lets shift boost", () => {
    assert.deepEqual(commandFromInput({ ...idle, forward: true }), { l: 50, r: 50 });
    assert.deepEqual(commandFromInput({ ...idle, forward: true, boost: true }), {
      l: 100,
      r: 100,
    });
  });

  it("stops when input is suppressed or the stick is in the deadzone", () => {
    assert.equal(commandFromInput({ ...idle, forward: true, suppressed: true }), "stop");
    assert.equal(commandFromInput({ ...idle, stick: { x: 0.02, y: 0.02 } }), "stop");
  });

  it("lets a deflected stick override the keys", () => {
    assert.deepEqual(
      commandFromInput({ ...idle, forward: true, stick: { x: 0, y: -1 }, limitPct: 100 }),
      { l: -100, r: -100 },
    );
  });
});

describe("stickFromPad", () => {
  it("treats button 0 as stop and flips the y axis", () => {
    assert.deepEqual(
      stickFromPad({ axes: [0, -1], buttons: [{ pressed: false }] }),
      { stick: { x: 0, y: 1 }, stop: false },
    );
    assert.equal(stickFromPad({ axes: [0, 0], buttons: [{ pressed: true }] }).stop, true);
  });
});

describe("nextBackoffMs", () => {
  it("doubles until fifteen seconds", () => {
    assert.deepEqual([0, 1, 2, 3, 4, 9].map(nextBackoffMs), [
      1000, 2000, 4000, 8000, 15000, 15000,
    ]);
  });
});
