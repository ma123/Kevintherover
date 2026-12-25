import type { MetadataRoute } from "next";
import { absoluteUrl, resolveSiteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/app", "/login", "/dev/", "/api/", "/auth/"],
      },
      // Robot Mety robil väčšinu CDN volaní na Verceli. Náhľadov odkazov na Facebooku sa zákaz netýka.
      { userAgent: "meta-webindexer", disallow: "/" },
    ],
    sitemap: absoluteUrl("/sitemap.xml", resolveSiteUrl()),
  };
}
