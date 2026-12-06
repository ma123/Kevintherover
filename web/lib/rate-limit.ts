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
    if (hits.size > 5000) hits.clear();
    hits.set(key, recent);
    return true;
  };
}

/** 5 waitlist posts per IP per 10 minutes. */
export const allowWaitlist = createRateLimiter(5, 10 * 60 * 1000);

/**
 * 3 posts per address per day, from any IP. Each post makes Brevo email that address,
 * so without this anyone could flood a stranger's inbox from many connections.
 */
export const allowWaitlistEmail = createRateLimiter(3, 24 * 60 * 60 * 1000);
