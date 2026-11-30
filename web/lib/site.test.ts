import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { homeDescription, homeTitle, newsletterRedirectUrl, resolveSiteUrl } from "./site.ts";

describe("public copy", () => {
  it("keeps the home snippet about the crossing", () => {
    assert.ok(homeTitle.length <= 70);
    assert.match(homeDescription, /3\.9 km/);
    assert.ok(homeDescription.length >= 80);
    assert.ok(homeDescription.length <= 170);
  });
});

describe("resolveSiteUrl", () => {
  it("uses an explicit origin and drops any path", () => {
    const url = resolveSiteUrl({ site: "https://kevin.example/rover/" });
    assert.equal(url.toString(), "https://kevin.example/");
  });

  it("accepts a host from the host that will serve production", () => {
    const url = resolveSiteUrl({ productionHost: "kevin.example" });
    assert.equal(url.toString(), "https://kevin.example/");
  });

  it("ignores a broken value and uses the next one", () => {
    const url = resolveSiteUrl({
      site: "not a url",
      productionHost: "",
      deploymentHost: "preview.example",
    });
    assert.equal(url.toString(), "https://preview.example/");
  });

  it("falls back to localhost", () => {
    assert.equal(resolveSiteUrl({}).toString(), "http://localhost:3000/");
  });
});

describe("newsletterRedirectUrl", () => {
  it("lands on the homepage confirmation", () => {
    assert.equal(
      newsletterRedirectUrl(new URL("https://kevin.example")),
      "https://kevin.example/?waitlist=confirmed",
    );
  });
});
