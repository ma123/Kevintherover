import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { originAllowed } from "./origin.ts";

describe("originAllowed", () => {
  it("allows a missing origin and a matching host", () => {
    assert.equal(originAllowed(null, "kevin.example.com"), true);
    assert.equal(originAllowed("https://kevin.example.com", "kevin.example.com"), true);
  });

  it("rejects a different site", () => {
    assert.equal(originAllowed("https://evil.example", "kevin.example.com"), false);
    assert.equal(originAllowed("not a url", "kevin.example.com"), false);
  });
});
