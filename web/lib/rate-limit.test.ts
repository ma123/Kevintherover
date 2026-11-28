import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createRateLimiter } from "./rate-limit.ts";

describe("createRateLimiter", () => {
  it("allows a burst and then blocks inside the window", () => {
    const allow = createRateLimiter(2, 1000);
    assert.equal(allow("1.1.1.1", 0), true);
    assert.equal(allow("1.1.1.1", 10), true);
    assert.equal(allow("1.1.1.1", 20), false);
  });

  it("lets a different key through", () => {
    const allow = createRateLimiter(1, 1000);
    assert.equal(allow("a", 0), true);
    assert.equal(allow("b", 0), true);
    assert.equal(allow("a", 10), false);
  });

  it("opens the window again after it expires", () => {
    const allow = createRateLimiter(1, 1000);
    assert.equal(allow("a", 0), true);
    assert.equal(allow("a", 1001), true);
  });
});
