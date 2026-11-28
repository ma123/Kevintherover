import type { MetadataRoute } from "next";
import { absoluteUrl, aspects, resolveSiteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = resolveSiteUrl();
  return [
    { url: absoluteUrl("/", origin), changeFrequency: "weekly", priority: 1 },
    ...aspects.map((aspect) => ({
      url: absoluteUrl(aspect.path, origin),
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
  ];
}
