import type { NextConfig } from "next";
import { articleRedirects } from "./lib/articles/redirects";

/**
 * Baseline headers for every page. frame-ancestors / X-Frame-Options keep another
 * site from loading mission control in a hidden frame and tricking a click on
 * the drive controls (clickjacking).
 */
const securityHeaders = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async redirects() {
    // 156 short notes were merged into longer guides. Old URLs land on the guide that absorbed them.
    return Object.entries(articleRedirects).map(([from, to]) => ({
      source: `/articles/${from}`,
      destination: `/articles/${to}`,
      permanent: true,
    }));
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
