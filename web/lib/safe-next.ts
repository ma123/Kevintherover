/**
 * Where to send the browser after sign-in. Only a path on this site.
 *
 * A plain "starts with one slash" check is not enough: the URL parser drops
 * tabs and newlines, so "/\t/evil.com" becomes "//evil.com" and leaves the site.
 * Resolve the value the way the redirect will, then require the same origin.
 */
export function safeNext(value: string | null, fallback = "/app"): string {
  if (!value || !value.startsWith("/") || /[\u0000-\u001f\u007f\\]/.test(value)) {
    return fallback;
  }
  const base = "https://same-origin.invalid";
  try {
    const url = new URL(value, base);
    if (url.origin !== base) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
