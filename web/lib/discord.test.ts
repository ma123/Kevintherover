import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { discordPayload, discordWebhookUrl, loginAlertMessage, requestContext, waitlistAlertMessage } from "./discord.ts";

describe("discordWebhookUrl", () => {
  it("accepts a Discord webhook", () => {
    assert.equal(
      discordWebhookUrl(" https://discord.com/api/webhooks/1/abc "),
      "https://discord.com/api/webhooks/1/abc",
    );
  });

  it("rejects anything else", () => {
    assert.equal(discordWebhookUrl(undefined), null);
    assert.equal(discordWebhookUrl(""), null);
    assert.equal(discordWebhookUrl("http://discord.com/api/webhooks/1/abc"), null);
    assert.equal(discordWebhookUrl("https://evil.example/api/webhooks/1/abc"), null);
    assert.equal(discordWebhookUrl("https://discord.com/channels/1"), null);
  });
});

describe("loginAlertMessage", () => {
  it("names the stage, method and email", () => {
    const text = loginAlertMessage({ stage: "attempt", method: "email", email: "marek@example.com", ip: "1.2.3.4", place: "Bratislava, SK" });
    assert.match(text, /Sign-in attempt\*\* · magic link/);
    assert.match(text, /`marek@example.com`/);
    assert.match(text, /`1.2.3.4` · `Bratislava, SK`/);
  });

  it("keeps input from escaping the code span", () => {
    const text = loginAlertMessage({ stage: "failure", method: "unknown", email: "a`@everyone\n**x**`@b.c" });
    const emailLine = text.split("\n")[1];
    assert.equal(emailLine.split("`").length, 3);
  });
});

describe("requestContext", () => {
  it("reads the Vercel headers", () => {
    const context = requestContext(
      new Headers({
        "x-forwarded-for": "5.6.7.8, 10.0.0.1",
        "x-vercel-ip-city": "Nov%C3%A9%20Z%C3%A1mky",
        "x-vercel-ip-country": "SK",
        "user-agent": "Test",
      }),
    );
    assert.deepEqual(context, { ip: "5.6.7.8", place: "Nové Zámky, SK", userAgent: "Test" });
  });
});

describe("waitlistAlertMessage", () => {
  it("says what happened to the signup", () => {
    assert.match(waitlistAlertMessage({ outcome: "created", email: "a@b.sk" }), /New subscriber/);
    assert.match(waitlistAlertMessage({ outcome: "already", email: "a@b.sk" }), /already on the list/);
    const failed = waitlistAlertMessage({ outcome: "failed", email: "a@b.sk", detail: "502 timeout" });
    assert.match(failed, /Subscribe failed/);
    assert.match(failed, /`502 timeout`/);
  });

  it("keeps the email inside its code span", () => {
    const line = waitlistAlertMessage({ outcome: "created", email: "x`@everyone`y@b.sk" }).split("\n")[1];
    assert.equal(line.split("`").length, 3);
  });
});

describe("discordPayload", () => {
  it("posts as Kevintherover, not the webhook's own name", () => {
    const payload = discordPayload("hi");
    assert.equal(payload.username, "Kevintherover");
    assert.deepEqual(payload.allowed_mentions, { parse: [] });
  });

  it("stays under Discord's 2000 character limit", () => {
    assert.equal(discordPayload("x".repeat(5000)).content.length, 2000);
  });
});
