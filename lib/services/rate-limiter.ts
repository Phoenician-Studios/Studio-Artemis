// Async so a shared store (Redis, Firestore) can replace the in-memory adapter
// without touching callers.
export type RateLimiter = {
  tryConsume: (key: string) => Promise<boolean>;
};

type InMemoryRateLimiterOptions = {
  limit: number;
  windowMs: number;
  now?: () => number;
};

// Sliding window per key. State lives in one server instance's memory, so
// each instance enforces its own limit: enough to blunt a single noisy client.
export const createInMemoryRateLimiter = ({
  limit,
  windowMs,
  now = Date.now,
}: InMemoryRateLimiterOptions): RateLimiter => {
  const hitsByKey = new Map<string, number[]>();

  const recentHits = (key: string, currentTime: number) =>
    (hitsByKey.get(key) ?? []).filter(
      (hitTime) => currentTime - hitTime < windowMs,
    );

  const tryConsume = async (key: string) => {
    const currentTime = now();
    const hits = recentHits(key, currentTime);
    const allowed = hits.length < limit;
    if (allowed) hits.push(currentTime);

    if (hits.length === 0) hitsByKey.delete(key);
    else hitsByKey.set(key, hits);

    return allowed;
  };

  return { tryConsume };
};
