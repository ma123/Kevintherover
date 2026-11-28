import type { MetadataRoute } from "next";
import { absoluteUrl, resolveSiteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/app", "/login", "/dev/", "/api/", "/auth/"],
    },
    sitemap: absoluteUrl("/sitemap.xml", resolveSiteUrl()),
  };
}
