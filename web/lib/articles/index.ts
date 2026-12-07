import { absoluteUrl, siteName } from "../site.ts";
import { cameraArticles } from "./camera.ts";
import { cameraArticlesMore } from "./camera-more.ts";
import { cameraArticlesThird } from "./camera-third.ts";
import { crossingArticles } from "./crossing.ts";
import { crossingArticlesMore } from "./crossing-more.ts";
import { crossingArticlesThird } from "./crossing-third.ts";
import { linkArticles } from "./link.ts";
import { linkArticlesMore } from "./link-more.ts";
import { linkArticlesThird } from "./link-third.ts";
import { robotArticles } from "./robot.ts";
import { robotArticlesMore } from "./robot-more.ts";
import { robotArticlesThird } from "./robot-third.ts";
import { robotArticlesFourth } from "./robot-fourth.ts";
import type { Article, ClusterId } from "./types.ts";

export type { Article, ClusterId } from "./types.ts";

export const clusterOrder: readonly ClusterId[] = ["camera", "robot", "link", "crossing"];

export const clusterCopy: Record<ClusterId, { label: string; dek: string }> = {
  camera: {
    label: "Security camera",
    dek: "Leave the phone where it is. Picture, sound, and a private call.",
  },
  robot: {
    label: "Mobile robot",
    dek: "The same phone, after it grows wheels.",
  },
  link: {
    label: "The link",
    dek: "How the call, the pairing, and the motor board fit together.",
  },
  crossing: {
    label: "The crossing",
    dek: "Leaving one point for another. The trip itself stays on the front page.",
  },
};

export const articles: readonly Article[] = [
  ...cameraArticles,
  ...cameraArticlesMore,
  ...cameraArticlesThird,
  ...robotArticles,
  ...robotArticlesMore,
  ...robotArticlesThird,
  ...robotArticlesFourth,
  ...linkArticles,
  ...linkArticlesMore,
  ...linkArticlesThird,
  ...crossingArticles,
  ...crossingArticlesMore,
  ...crossingArticlesThird,
];

const bySlug = new Map(articles.map((item) => [item.slug, item]));

export function articleBySlug(slug: string): Article | undefined {
  return bySlug.get(slug);
}

export function articlesInCluster(cluster: ClusterId): readonly Article[] {
  return articles.filter((item) => item.cluster === cluster);
}

export function relatedArticles(article: Article, count = 3): Article[] {
  const peers = articles.filter((item) => item.cluster === article.cluster && item.slug !== article.slug);
  const start = peers.findIndex((item) => item.slug > article.slug);
  const ordered = start === -1 ? peers : [...peers.slice(start), ...peers.slice(0, start)];
  return ordered.slice(0, count);
}

export function articlePath(article: Article): string {
  return `/articles/${article.slug}`;
}

export function articleJsonLd(article: Article) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: article.title,
        description: article.description,
        url: absoluteUrl(articlePath(article)),
        author: { "@type": "Organization", name: siteName },
        isPartOf: {
          "@type": "WebSite",
          name: siteName,
          url: absoluteUrl("/"),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: siteName, item: absoluteUrl("/") },
          { "@type": "ListItem", position: 2, name: "Articles", item: absoluteUrl("/articles") },
          {
            "@type": "ListItem",
            position: 3,
            name: article.title,
            item: absoluteUrl(articlePath(article)),
          },
        ],
      },
    ],
  };
}
