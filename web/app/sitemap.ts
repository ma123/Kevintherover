import type { MetadataRoute } from "next";
import { articlePath, articles } from "@/lib/articles";
import { absoluteUrl, resolveSiteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = resolveSiteUrl();
  return [
    { url: absoluteUrl("/", origin), changeFrequency: "weekly", priority: 1 },
    { url: absoluteUrl("/articles", origin), changeFrequency: "weekly", priority: 0.8 },
    { url: absoluteUrl("/privacy", origin), changeFrequency: "yearly", priority: 0.2 },
    { url: absoluteUrl("/terms", origin), changeFrequency: "yearly", priority: 0.2 },
    ...articles.map((item) => ({
      url: absoluteUrl(articlePath(item), origin),
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];
}
