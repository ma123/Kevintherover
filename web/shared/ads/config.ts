/**
 * Hlavný vypínač reklamy. Kým nie je vo Verceli nastavená premenná
 * NEXT_PUBLIC_GOOGLE_ADSENSE_CLIENT, nič z priečinka ads/ sa nevykreslí ani nenačíta.
 * Číta sa len na serveri a do prehliadača ide cez props.
 */

/** Certifikačné ID Googlu v ads.txt, rovnaké pre všetkých vydavateľov. */
const GOOGLE_CERTIFICATION_ID = "f08c47fec0942fa0";

/** Publisher ID v tvare `ca-pub-…`, prijme aj `pub-…`. Neplatná hodnota = reklama vypnutá. */
export function getAdsClient(): string | null {
  const match = /^(?:ca-)?(pub-\d{16})$/.exec(process.env.NEXT_PUBLIC_GOOGLE_ADSENSE_CLIENT?.trim() ?? "");
  return match ? `ca-${match[1]}` : null;
}

/** Publisher ID iba na produkcii Vercelu, nie v náhľade ani lokálne. */
export function getLiveAdsClient(): string | null {
  return process.env.VERCEL_ENV === "production" ? getAdsClient() : null;
}

export function buildAdsTxt(client: string): string {
  return `google.com, ${client.replace(/^ca-/, "")}, DIRECT, ${GOOGLE_CERTIFICATION_ID}\n`;
}

/** Celá odpoveď pre app/ads.txt/route.ts. Pri vypnutej reklame vráti 404. */
export function adsTxtResponse(): Response {
  const client = getAdsClient();
  if (!client) return new Response("Not found\n", { status: 404 });
  return new Response(buildAdsTxt(client), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

/** Do `metadata.other` v hlavnom layoute: overenie webu v AdSense bez načítania skriptu. */
export function adsMetadata(): Record<string, string> {
  const client = getAdsClient();
  return client ? { "google-adsense-account": client } : {};
}

/**
 * Pri zapnutej reklame uvoľní Content-Security-Policy, inak ju vráti bez zmeny.
 * AdSense mení zoznam domén, preto sa nedajú vymenovať a povoľuje sa ľubovoľné HTTPS.
 */
export function withAdsCsp(csp: string): string {
  if (!getLiveAdsClient()) return csp;
  const open = new Set(["script-src", "connect-src", "frame-src", "style-src", "font-src", "img-src"]);
  return csp
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [name, ...sources] = part.split(/\s+/);
      if (!open.has(name) || sources.includes("https:")) return part;
      return [name, ...sources.filter((s) => s !== "'none'"), "https:"].join(" ");
    })
    .join("; ");
}
