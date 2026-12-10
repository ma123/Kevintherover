import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isFresh, motionEmail, readAlertSender, sendMotionEmail, tamperEmail } from "./motion-alert.ts";

const now = Date.parse("2026-12-10T15:00:00Z");

describe("readAlertSender", () => {
  it("needs both a key and a sender address", () => {
    assert.equal(readAlertSender({ BREVO_API_KEY: "xkeysib-12345678" }), null);
    assert.equal(readAlertSender({ BREVO_SENDER_EMAIL: "kevin@example.com" }), null);
    assert.equal(readAlertSender({ BREVO_API_KEY: "xkeysib-12345678", BREVO_SENDER_EMAIL: "not an address" }), null);
    assert.deepEqual(readAlertSender({ BREVO_API_KEY: " xkeysib-12345678 ", BREVO_SENDER_EMAIL: "kevin@example.com" }), {
      apiKey: "xkeysib-12345678",
      email: "kevin@example.com",
      name: "Kevin the Rover",
    });
  });
});

describe("isFresh", () => {
  it("alerts only for events from the last few minutes", () => {
    assert.equal(isFresh(new Date(now - 30_000).toISOString(), now), true);
    assert.equal(isFresh(new Date(now - 10 * 60_000).toISOString(), now), false);
    assert.equal(isFresh(new Date(now + 10 * 60_000).toISOString(), now), false);
    assert.equal(isFresh("nope", now), false);
  });
});

describe("motionEmail", () => {
  it("names the camera and links to mission control", () => {
    const email = motionEmail({ cameraName: "Door cam", score: 0.123, appUrl: "https://www.kevintherover.com/app" });
    assert.equal(email.subject, "Motion on Door cam");
    assert.match(email.text, /12% of the picture/);
    assert.match(email.text, /https:\/\/www\.kevintherover\.com\/app/);
    assert.match(email.html, /href="https:\/\/www\.kevintherover\.com\/app"/);
  });

  it("keeps an odd name out of the markup and on one subject line", () => {
    const email = motionEmail({ cameraName: "<b>Hi</b>\r\nBcc: x@y.z", score: 0, appUrl: "https://a.b/app" });
    assert.equal(email.subject.includes("\n"), false);
    assert.equal(email.html.includes("<b>Hi</b>"), false);
    assert.match(email.html, /&lt;b&gt;Hi&lt;\/b&gt;/);
    assert.match(email.text, /1% of the picture/);
  });
});

describe("sendMotionEmail", () => {
  const sender = { apiKey: "xkeysib-12345678", email: "kevin@example.com", name: "Kevin the Rover" };
  const email = { subject: "s", html: "<p>h</p>", text: "t" };

  it("posts one message to the owner with the key in the header", async () => {
    let seen: { url: string; init: RequestInit } | null = null;
    const result = await sendMotionEmail({
      sender,
      to: "owner@example.com",
      email,
      fetchImpl: async (url, init) => {
        seen = { url: String(url), init: init ?? {} };
        return new Response("{}", { status: 201 });
      },
    });
    assert.deepEqual(result, { ok: true });
    assert.ok(seen);
    const { url, init } = seen as { url: string; init: RequestInit };
    assert.equal(url, "https://api.brevo.com/v3/smtp/email");
    assert.equal((init.headers as Record<string, string>)["api-key"], sender.apiKey);
    const body = JSON.parse(String(init.body));
    assert.deepEqual(body.to, [{ email: "owner@example.com" }]);
    assert.equal(body.sender.email, "kevin@example.com");
  });

  it("reports a refused or failed send", async () => {
    assert.deepEqual(
      await sendMotionEmail({ sender, to: "o@e.com", email, fetchImpl: async () => new Response("", { status: 401 }) }),
      { ok: false, status: 401 },
    );
    assert.deepEqual(
      await sendMotionEmail({
        sender,
        to: "o@e.com",
        email,
        fetchImpl: async () => {
          throw new Error("down");
        },
      }),
      { ok: false, status: 502 },
    );
  });
});

describe("tamperEmail", () => {
  it("says the camera was covered, and that it may just be dark", () => {
    const email = tamperEmail({ cameraName: "Door cam", kind: "covered", appUrl: "https://a.b/app" });
    assert.equal(email.subject, "Door cam was covered");
    assert.match(email.text, /covered/);
    assert.match(email.text, /fully dark/);
    assert.match(email.html, /href="https:\/\/a\.b\/app"/);
  });

  it("says the camera was moved, with an odd name kept out of the markup", () => {
    const email = tamperEmail({ cameraName: "<i>x</i>\nBcc: y", kind: "moved", appUrl: "https://a.b/app" });
    assert.equal(email.subject.includes("\n"), false);
    assert.match(email.subject, /was moved$/);
    assert.equal(email.html.includes("<i>x</i>"), false);
  });
});
