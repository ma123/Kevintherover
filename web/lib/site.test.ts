import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  aspects,
  faqs,
  homeDescription,
  homeTitle,
  resolveSiteUrl,
} from "./site.ts";

describe("public copy", () => {
  it("keeps the home snippet short enough for a search result", () => {
    assert.ok(homeTitle.length <= 70);
    assert.ok(homeDescription.length >= 80);
    assert.ok(homeDescription.length <= 170);
  });

  it("gives each aspect its own path, title, and snippet", () => {
    const paths = new Set(aspects.map((aspect) => aspect.path));
    const titles = new Set(aspects.map((aspect) => aspect.title));
    assert.equal(paths.size, 3);
    assert.equal(titles.size, 3);
    for (const aspect of aspects) {
      assert.equal(aspect.heading, aspect.title);
      assert.ok(aspect.description.length >= 80);
      assert.ok(aspect.description.length <= 170);
      assert.ok(aspect.paragraphs.length >= 3);
      assert.ok(aspect.summary.length > 0);
    }
  });

  it("answers the three jobs in the questions", () => {
    const blob = faqs.map((item) => `${item.question} ${item.answer}`).join(" ").toLowerCase();
    assert.match(blob, /point/);
    assert.match(blob, /smartphone|phone/);
    assert.match(blob, /platform/);
    assert.equal(new Set(faqs.map((item) => item.question)).size, faqs.length);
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
