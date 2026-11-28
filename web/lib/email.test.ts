import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normalizeEmail } from "./email.ts";

describe("normalizeEmail", () => {
  it("trims a normal address", () => {
    assert.equal(normalizeEmail("  Ada@Example.com "), "Ada@Example.com");
  });

  it("rejects a missing domain", () => {
    assert.equal(normalizeEmail("ada@localhost"), null);
    assert.equal(normalizeEmail("not an email"), null);
    assert.equal(normalizeEmail(""), null);
  });
});
