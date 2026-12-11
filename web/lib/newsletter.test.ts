import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { addBrevoContact, CONFIRM_TTL_MS, confirmEmail, confirmToken, readConfirmToken } from "./newsletter.ts";

const key = "xkeysib-test-key-123456";
const now = Date.parse("2026-12-11T08:00:00Z");

describe("confirm tokens", () => {
  it("round-trips an address while fresh", () => {
    const token = confirmToken("Ana@Example.com", now, key);
    assert.equal(readConfirmToken(token, now + 1000, key), "Ana@Example.com");
  });

  it("refuses an expired, altered, or foreign token", () => {
    const token = confirmToken("ana@example.com", now, key);
    assert.equal(readConfirmToken(token, now + CONFIRM_TTL_MS + 1, key), null);
    assert.equal(readConfirmToken(token, now, "another-key-12345678"), null);
    const [address, expiry, signature] = token.split(".");
    const other = Buffer.from("eve@example.com").toString("base64url");
    assert.equal(readConfirmToken(`${other}.${expiry}.${signature}`, now, key), null);
    assert.equal(readConfirmToken(`${address}.${Number(expiry) + 1000}.${signature}`, now, key), null);
    assert.equal(readConfirmToken("nonsense", now, key), null);
    assert.equal(readConfirmToken("a.b.c", now, key), null);
  });
});

describe("confirmEmail", () => {
  it("links to the confirm page in text and markup", () => {
    const url = "https://www.kevintherover.com/newsletter/confirm?token=a.b.c&x=1";
    const email = confirmEmail(url);
    assert.match(email.text, /Confirm: https:\/\/www\.kevintherover\.com\/newsletter\/confirm\?token=a\.b\.c&x=1/);
    assert.match(email.html, /href="https:\/\/www\.kevintherover\.com\/newsletter\/confirm\?token=a\.b\.c&amp;x=1"/);
    assert.match(email.text, /7 days/);
  });
});

describe("addBrevoContact", () => {
  it("creates or updates a contact without a list", async () => {
    let body: Record<string, unknown> = {};
    const ok = await addBrevoContact({
      apiKey: key,
      email: "ana@example.com",
      fetchImpl: async (_url, init) => {
        body = JSON.parse(String(init?.body));
        return new Response("{}", { status: 201 });
      },
    });
    assert.equal(ok, true);
    assert.deepEqual(body, { email: "ana@example.com", updateEnabled: true });
  });

  it("reports a failure instead of throwing", async () => {
    assert.equal(
      await addBrevoContact({
        apiKey: key,
        email: "a@b.c",
        fetchImpl: async () => {
          throw new Error("down");
        },
      }),
      false,
    );
  });
});
