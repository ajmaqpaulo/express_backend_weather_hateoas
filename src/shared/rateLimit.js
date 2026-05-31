import { config } from './config.js';

/**
 * Fixed-window per-IP limiter using an in-memory Map. Production setups
 * with multiple replicas would back this with Redis; for the showcase the
 * single-process implementation makes the demo easier to follow.
 *
 * Sets the standard headers from the IETF draft `RateLimit Header Fields`:
 *   - RateLimit-Limit       window size (per minute by default)
 *   - RateLimit-Remaining   how many calls are left in the current window
 *   - RateLimit-Reset       seconds until the window resets
 * On 429 we also set `Retry-After: <seconds>` so old clients honor it.
 */
export function rateLimitMiddleware() {
  const { windowMs, max } = config.rateLimit;
  /** @type {Map<string, { count: number; resetAt: number }>} */
  const buckets = new Map();

  // Periodic cleanup so the map does not grow forever for one-shot IPs.
  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of buckets) {
      if (entry.resetAt <= now) buckets.delete(key);
    }
  }, windowMs).unref();

  return (req, res, next) => {
    const key = clientKey(req);
    const now = Date.now();
    let entry = buckets.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      buckets.set(key, entry);
    }
    entry.count += 1;

    const remaining = Math.max(0, max - entry.count);
    const resetSec = Math.max(0, Math.ceil((entry.resetAt - now) / 1000));
    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(remaining));
    res.setHeader('RateLimit-Reset', String(resetSec));

    if (entry.count > max) {
      res.setHeader('Retry-After', String(resetSec));
      return res.status(429).json({
        code: 'RATE_LIMITED',
        message: 'Too many requests; slow down.',
        retryAfterSec: resetSec,
        requestId: req.requestId,
      });
    }
    next();
  };
}

function clientKey(req) {
  // Honor X-Forwarded-For when behind a trusted proxy; otherwise socket IP.
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.socket.remoteAddress ?? 'unknown';
}
