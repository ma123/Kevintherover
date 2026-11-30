/** Public origin and the homepage snippet. The trip stays the front page. */

export const siteName = "Kevin the Rover";

export const homeTitle = "Kevin the Rover — 3.9 km to the next village";

export const homeDescription =
  "Hi. I'm an old phone on wheels, trying to cross 3.9 km of Slovak fields to the next village. The internet can watch.";

type SiteEnv = {
  site?: string | undefined;
  productionHost?: string | undefined;
  deploymentHost?: string | undefined;
};

/** Prefer an explicit site URL, then the Vercel production host, then this deployment. */
export function resolveSiteUrl(env: SiteEnv = currentSiteEnv()): URL {
  return (
    parseOrigin(env.site) ??
    parseOrigin(env.productionHost, "https") ??
    parseOrigin(env.deploymentHost, "https") ??
    new URL("http://localhost:3000")
  );
}

function currentSiteEnv(): SiteEnv {
  return {
    site: process.env.NEXT_PUBLIC_SITE_URL,
    productionHost: process.env.VERCEL_PROJECT_PRODUCTION_URL,
    deploymentHost: process.env.VERCEL_URL,
  };
}

function parseOrigin(value: string | undefined, fallbackProtocol?: "https"): URL | null {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) return null;
  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : fallbackProtocol
      ? `${fallbackProtocol}://${trimmed}`
      : "";
  if (!withProtocol) return null;
  try {
    const url = new URL(withProtocol);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return new URL(url.origin);
  } catch {
    return null;
  }
}

export function absoluteUrl(path: string, origin: URL = resolveSiteUrl()): string {
  return new URL(path, origin).toString();
}

/** Where Brevo sends the person after they confirm the newsletter note. */
export function newsletterRedirectUrl(origin: URL = resolveSiteUrl()): string {
  const url = new URL("/", origin);
  url.searchParams.set("waitlist", "confirmed");
  return url.toString();
}

export function websiteJsonLd(origin: URL = resolveSiteUrl()) {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: siteName,
    url: origin.toString(),
    description: homeDescription,
  };
}

/** One inbox for people, privacy requests, and the terms. */
export const contactEmail = "kevintherover@gmail.com";
