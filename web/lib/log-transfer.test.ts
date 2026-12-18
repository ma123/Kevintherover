import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { LogReceiver, logRequest, progressText, safeLogName } from "./log-transfer.ts";

const bytes = (...values: number[]) => new Uint8Array(values).buffer;

describe("log download", () => {
  it("asks for hours, or for everything", () => {
    assert.equal(logRequest(24), '{"t":"logs","hours":24}');
    assert.equal(logRequest(null), '{"t":"logs"}');
  });

  it("puts the pieces together in order", () => {
    const receiver = new LogReceiver();
    assert.deepEqual(receiver.accept('{"t":"logs_wait","reason":"packing"}'), { progress: { step: "packing" } });
    receiver.accept('{"t":"logs","name":"kevin-logs-1.zip","size":5}');
    assert.deepEqual(receiver.accept(bytes(1, 2, 3)), { progress: { step: "receiving", received: 3, size: 5 } });
    assert.deepEqual(receiver.accept('{"t":"logs_wait","reason":"driving"}'), {
      progress: { step: "paused", received: 3, size: 5 },
    });
    receiver.accept(bytes(4, 5));
    const result = receiver.accept('{"t":"logs_end"}');
    assert.ok(result && "done" in result);
    assert.equal(result.done.name, "kevin-logs-1.zip");
    assert.deepEqual(result.done.bytes.flatMap((part) => [...part]), [1, 2, 3, 4, 5]);
  });

  it("refuses a short file, a long one, and bytes before the header", () => {
    const short = new LogReceiver();
    short.accept('{"t":"logs","name":"a.zip","size":5}');
    short.accept(bytes(1));
    assert.match((short.accept('{"t":"logs_end"}') as { error: string }).error, /incomplete/);

    const long = new LogReceiver();
    long.accept('{"t":"logs","name":"a.zip","size":1}');
    assert.ok("error" in (long.accept(bytes(1, 2)) ?? {}));
    assert.ok("error" in (new LogReceiver().accept(bytes(1)) ?? {}));
    for (const size of ["1e12", "-1", "1.5", '"5"', "null"]) {
      assert.ok("error" in (new LogReceiver().accept(`{"t":"logs","name":"a.zip","size":${size}}`) ?? {}), size);
    }
  });

  it("says why the phone has nothing to send", () => {
    assert.deepEqual(new LogReceiver().accept('{"t":"logs_error","reason":"empty"}'), {
      error: "The phone has no logs for that time.",
    });
    assert.ok("error" in (new LogReceiver().accept('{"t":"logs_error","reason":"constructor"}') ?? {}));
  });

  it("ignores what it does not know", () => {
    for (const data of ["nonsense", "null", "[]", '{"t":"other"}', 5, undefined]) {
      assert.equal(new LogReceiver().accept(data), null);
    }
  });

  it("does not trust the file name", () => {
    assert.equal(safeLogName("kevin-logs-20261218-134400.zip"), "kevin-logs-20261218-134400.zip");
    assert.equal(safeLogName("../../evil.zip"), "evil.zip");
    assert.equal(safeLogName("run.exe"), "kevin-logs.zip");
    assert.equal(safeLogName(undefined), "kevin-logs.zip");
  });

  it("shows how far it is", () => {
    assert.equal(
      progressText({ step: "receiving", received: 1_048_576, size: 2_097_152 }),
      "Downloading · 50% of 2.0 MB",
    );
    assert.equal(progressText({ step: "paused", received: 1, size: 4 }), "Waiting while Kevin drives · 25%");
  });
});
