import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { articles, articlesInCluster, clusterOrder } from "./articles/index.ts";

describe("articles", () => {
  it("publishes fifty notes with unique slugs and titles", () => {
    assert.equal(articles.length, 50);
    assert.equal(new Set(articles.map((item) => item.slug)).size, 50);
    assert.equal(new Set(articles.map((item) => item.title)).size, 50);
    for (const item of articles) {
      assert.match(item.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      assert.ok(item.description.length >= 80);
      assert.ok(item.description.length <= 200);
      assert.ok(item.paragraphs.length >= 4);
      assert.ok(item.paragraphs.every((paragraph) => paragraph.length > 40));
    }
  });

  it("keeps the four groups in the planned sizes", () => {
    const sizes = Object.fromEntries(clusterOrder.map((id) => [id, articlesInCluster(id).length]));
    assert.deepEqual(sizes, { camera: 16, robot: 18, link: 10, crossing: 6 });
  });
});
