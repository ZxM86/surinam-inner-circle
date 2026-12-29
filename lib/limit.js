// Limits how often something may happen per visitor.
//
// It counts in the memory of this one instance, and Cloudflare runs several, so it is the second
// line. The first is the firewall rule in docs/setup.md, which also stops requests before they
// cost anything. Nothing is written down: an address is forgotten when the instance stops.

export function createLimiter({ max, window, remember = 10_000 }) {
  const seen = new Map(); // visitor → the times that counted, oldest visitor first

  // Returns 0 and counts it when it's allowed, or the milliseconds until it is.
  return (visitor, now = Date.now()) => {
    const times = (seen.get(visitor) ?? []).filter((time) => time > now - window);
    const wait = times.length < max ? 0 : times[0] + window - now;
    if (!wait) times.push(now);
    seen.delete(visitor);
    seen.set(visitor, times);
    if (seen.size > remember) seen.delete(seen.keys().next().value);
    return wait;
  };
}
