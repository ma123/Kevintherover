/**
 * In-memory limiter. Each server instance has its own map, and a cold
 * start forgets the counts. That is the basic limiter for the waitlist
 * route: enough to slow a script, without another hosted service.
 */
export function createRateLimiter(limit: number, windowMs: number) {
  const hits = new Map<string, number[]>();

  return function allow(key: string, now = Date.now()): boolean {
    const recent = (hits.get(key) ?? []).filter((stamp) => now - stamp < windowMs);
    if (recent.length >= limit) {
      hits.set(key, recent);
      return false;
    }
    recent.push(now);
    if (hits.size > MAX_KEYS) forgetExpired(hits, now, windowMs);
    hits.set(key, recent);
    return true;
  };
}

/** Past this many keys the map drops keys whose window has passed. */
const MAX_KEYS = 5000;
/** A last guard against memory: past this, everything is forgotten. */
const HARD_MAX_KEYS = 50_000;

/**
 * Clearing the whole map at the soft cap let anyone with enough fresh keys reset
 * every other caller's count. Only expired keys go now.
 */
function forgetExpired(hits: Map<string, number[]>, now: number, windowMs: number) {
  for (const [key, stamps] of hits) {
    if (stamps.every((stamp) => now - stamp >= windowMs)) hits.delete(key);
  }
  if (hits.size > HARD_MAX_KEYS) hits.clear();
}

/** 5 waitlist posts per IP per 10 minutes. */
export const allowWaitlist = createRateLimiter(5, 10 * 60 * 1000);

/**
 * 3 posts per address per day, from any IP. Each post makes Brevo email that address,
 * so without this anyone could flood a stranger's inbox from many connections.
 */
export const allowWaitlistEmail = createRateLimiter(3, 24 * 60 * 60 * 1000);
