import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { safeNext } from "./safe-next.ts";

describe("safeNext", () => {
  it("keeps a path on this site", () => {
    assert.equal(safeNext("/app"), "/app");
    assert.equal(safeNext("/app?robot=1#map"), "/app?robot=1#map");
  });

  it("falls back for anything that could leave the site", () => {
    for (const value of [
      null,
      "",
      "app",
      "//evil.com",
      "/\\evil.com",
      "/\t/evil.com",
      "/\n/evil.com",
      "/\r/evil.com",
      "https://evil.com",
    ]) {
      assert.equal(safeNext(value), "/app", JSON.stringify(value));
    }
  });
});
