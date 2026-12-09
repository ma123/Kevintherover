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

  it("keeps a blocked key blocked when many new keys arrive", () => {
    const allow = createRateLimiter(1, 1000);
    assert.equal(allow("victim", 0), true);
    for (let i = 0; i < 6000; i += 1) allow(`flood-${i}`, 10);
    assert.equal(allow("victim", 20), false);
  });

  it("forgets keys whose window has passed", () => {
    const allow = createRateLimiter(1, 1000);
    for (let i = 0; i < 5001; i += 1) allow(`old-${i}`, 0);
    allow("new", 2000);
    assert.equal(allow("old-1", 2001), true);
  });
});
