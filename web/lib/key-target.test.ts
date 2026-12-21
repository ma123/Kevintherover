import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { keyTarget, keyTargetOf } from "./key-target.ts";

describe("key target", () => {
  it("a speed slider is not typing: Space stops, only the arrows stay with it", () => {
    assert.equal(keyTarget("INPUT", "range", false), "slider");
    assert.equal(keyTarget("input", "RANGE", false), "slider");
  });

  it("text fields keep every key", () => {
    assert.equal(keyTarget("INPUT", null, false), "text");
    assert.equal(keyTarget("INPUT", "text", false), "text");
    assert.equal(keyTarget("INPUT", "number", false), "text");
    assert.equal(keyTarget("INPUT", "email", false), "text");
    assert.equal(keyTarget("TEXTAREA", null, false), "text");
    assert.equal(keyTarget("SELECT", null, false), "text");
    assert.equal(keyTarget("DIV", null, true), "text");
  });

  it("buttons and boxes drive and stop like the page", () => {
    assert.equal(keyTarget("INPUT", "checkbox", false), "none");
    assert.equal(keyTarget("INPUT", "radio", false), "none");
    assert.equal(keyTarget("INPUT", "submit", false), "none");
    assert.equal(keyTarget("BUTTON", "button", false), "none");
    assert.equal(keyTarget("DIV", null, false), "none");
  });

  it("outside a browser nothing is focused", () => {
    assert.equal(keyTargetOf(null), "none");
    assert.equal(keyTargetOf({} as EventTarget), "none");
  });
});
