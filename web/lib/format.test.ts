import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatWhen } from "./format.ts";

describe("formatWhen", () => {
  it("shows Bratislava time on the server and in the browser alike", () => {
    // 17:30 UTC in December is 18:30 in Bratislava (CET).
    assert.equal(formatWhen("2026-12-09T17:30:00Z"), "9 Dec 2026, 18:30");
  });

  it("says unknown for a date it cannot read", () => {
    assert.equal(formatWhen("not a date"), "unknown");
  });
});
