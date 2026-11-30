import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { claimErrorMessage, normalizePairCode, normalizeRobotId } from "./pair-code.ts";

describe("normalizePairCode", () => {
  it("uppercases and trims a live code", () => {
    assert.equal(normalizePairCode("  ab3npq "), "AB3NPQ");
  });

  it("ignores spaces and dashes people type between groups", () => {
    assert.equal(normalizePairCode("AB3 NPQ"), "AB3NPQ");
    assert.equal(normalizePairCode("ab3-npq"), "AB3NPQ");
  });

  it("rejects letters that are easy to misread", () => {
    assert.equal(normalizePairCode("IIIIII"), null);
    assert.equal(normalizePairCode("ABCDE0"), null);
    assert.equal(normalizePairCode("ABC"), null);
  });
});

describe("normalizeRobotId", () => {
  it("accepts a uuid", () => {
    assert.equal(
      normalizeRobotId("11111111-1111-4111-8111-111111111111"),
      "11111111-1111-4111-8111-111111111111",
    );
  });

  it("rejects anything else", () => {
    assert.equal(normalizeRobotId("robot-1"), null);
  });
});

describe("claimErrorMessage", () => {
  it("maps the database exceptions", () => {
    assert.match(claimErrorMessage("pairing code expired"), /expired/i);
    assert.match(claimErrorMessage("robot is already paired"), /already has an operator/);
    assert.match(claimErrorMessage("invalid pairing code"), /does not match/);
    assert.match(claimErrorMessage("anonymous users cannot claim a robot"), /email/);
  });
});
