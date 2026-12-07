import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  articleBySlug,
  articleRedirects,
  articles,
  articlesInCluster,
  clusterOrder,
  wordCount,
} from "./articles/index.ts";
import { tools } from "./tools/index.ts";
import { toolGuides } from "./tools/guides.ts";
import type { Block } from "./articles/types.ts";

function texts(blocks: readonly Block[]): string[] {
  return blocks.flatMap((block) => {
    if (typeof block === "string") return [block];
    if ("list" in block) return [...block.list];
    if ("table" in block) return [...block.table.head, ...block.table.rows.flat()];
    if ("callout" in block) return [block.callout];
    return [block.caption];
  });
}

const allText = (slug: string): string[] => {
  const item = articleBySlug(slug)!;
  return [
    ...item.summary,
    ...texts(item.intro),
    ...item.sections.flatMap((section) => texts(section.body)),
    ...item.faq.map((entry) => entry.a),
  ];
};

describe("articles", () => {
  it("publishes long-form guides with unique slugs and titles", () => {
    assert.ok(articles.length >= 20);
    assert.equal(new Set(articles.map((item) => item.slug)).size, articles.length);
    assert.equal(new Set(articles.map((item) => item.title)).size, articles.length);
    for (const item of articles) {
      assert.match(item.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      assert.ok(item.description.length >= 100 && item.description.length <= 165, item.slug);
      assert.ok(item.summary.length >= 3, item.slug);
      assert.ok(item.sections.length >= 3, item.slug);
      assert.ok(wordCount(item) >= 600, `${item.slug} is thin: ${wordCount(item)} words`);
      assert.match(item.updated, /^\d{4}-\d{2}-\d{2}$/);
      const ids = item.sections.map((section) => section.id);
      assert.equal(new Set(ids).size, ids.length, item.slug);
    }
  });

  it("covers every group", () => {
    for (const cluster of clusterOrder) assert.ok(articlesInCluster(cluster).length >= 3, cluster);
  });

  it("only links to pages and anchors that exist", () => {
    const toolSlugs = new Set(tools.map((tool) => tool.slug));
    const sources = [
      ...articles.map((item) => ({ from: item.slug, lines: allText(item.slug) })),
      ...Object.entries(toolGuides).map(([slug, guide]) => ({
        from: `tool ${slug}`,
        lines: [...guide.sections.flatMap((section) => texts(section.body)), ...guide.faq.map((entry) => entry.a)],
      })),
    ];
    for (const { from, lines } of sources) {
      for (const line of lines) {
        for (const match of line.matchAll(/\]\(([^)\s]+)\)/g)) {
          const href = match[1]!;
          if (href === "/" || href === "/articles" || href === "/tools") continue;
          const [path, anchor] = href.split("#");
          if (path === "") {
            const own = articleBySlug(from);
            assert.ok(own?.sections.some((section) => section.id === anchor), `${from} → ${href}`);
            continue;
          }
          const [, kind, slug] = path!.split("/");
          if (kind === "tools") {
            assert.ok(toolSlugs.has(slug!), `${from} → ${href}`);
            continue;
          }
          assert.equal(kind, "articles", `${from} → ${href}`);
          const target = articleBySlug(slug!);
          assert.ok(target, `${from} → ${href}`);
          if (anchor) assert.ok(target.sections.some((section) => section.id === anchor), `${from} → ${href}`);
        }
      }
    }
  });

  it("redirects every retired note to a live guide", () => {
    const live = new Set(articles.map((item) => item.slug));
    const retired = Object.keys(articleRedirects);
    assert.equal(retired.length + live.size >= 156, true);
    for (const [from, to] of Object.entries(articleRedirects)) {
      assert.ok(!live.has(from), `${from} is both live and redirected`);
      assert.ok(live.has(to), `${from} → missing ${to}`);
    }
    for (const item of articles) {
      for (const old of item.replaces) assert.equal(articleRedirects[old], item.slug);
    }
  });

  it("gives every tool an explanation", () => {
    for (const tool of tools) {
      const guide = toolGuides[tool.slug];
      assert.ok(guide, tool.slug);
      assert.ok(guide.sections.length >= 2, tool.slug);
    }
  });
});
