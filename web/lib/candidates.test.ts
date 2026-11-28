import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CandidateBuffer } from "./rtc/candidates.ts";

describe("CandidateBuffer", () => {
  it("holds candidates until the remote description is ready", () => {
    const buffer = new CandidateBuffer<string>();
    assert.equal(buffer.push("a"), null);
    assert.deepEqual(buffer.flush(), ["a"]);
    assert.equal(buffer.push("b"), "b");
    buffer.reset();
    assert.equal(buffer.push("c"), null);
  });
});
