import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { healthEmail, isAuthorized, isHealthKind, readHealthSecret } from "./camera-health.ts";

describe("readHealthSecret", () => {
  it("needs a long enough secret", () => {
    assert.equal(readHealthSecret({}), null);
    assert.equal(readHealthSecret({ CAMERA_HEALTH_SECRET: "short" }), null);
    assert.equal(readHealthSecret({ CAMERA_HEALTH_SECRET: " 0123456789abcdef01234567 " }), "0123456789abcdef01234567");
  });
});

describe("isAuthorized", () => {
  const secret = "0123456789abcdef01234567";
  it("accepts only the exact bearer secret", () => {
    assert.equal(isAuthorized(`Bearer ${secret}`, secret), true);
    assert.equal(isAuthorized(`Bearer ${secret}x`, secret), false);
    assert.equal(isAuthorized(secret, secret), false);
    assert.equal(isAuthorized(null, secret), false);
    assert.equal(isAuthorized("Bearer ", secret), false);
  });
});

describe("healthEmail", () => {
  const appUrl = "https://www.kevintherover.com/app";

  it("says a camera is offline, with its last battery", () => {
    const email = healthEmail({ kind: "offline", cameraName: "Door cam", battery: 42, appUrl });
    assert.equal(email.subject, "Door cam is offline");
    assert.match(email.text, /more than 5 minutes/);
    assert.match(email.text, /42%/);
  });

  it("says it is back, and that one is not charging", () => {
    assert.equal(healthEmail({ kind: "online", cameraName: "Door cam", battery: null, appUrl }).subject, "Door cam is back online");
    const unplugged = healthEmail({ kind: "unplugged", cameraName: "Door cam", battery: 63, appUrl });
    assert.equal(unplugged.subject, "Door cam is not charging");
    assert.match(unplugged.text, /63%/);
  });

  it("keeps an odd name out of the markup and the subject on one line", () => {
    const email = healthEmail({ kind: "offline", cameraName: "<b>x</b>\r\nBcc: y", battery: null, appUrl });
    assert.equal(email.subject.includes("\n"), false);
    assert.equal(email.html.includes("<b>x</b>"), false);
    assert.doesNotMatch(email.text, /battery was/);
  });

  it("knows its kinds", () => {
    assert.equal(isHealthKind("offline"), true);
    assert.equal(isHealthKind("motion"), false);
  });
});
