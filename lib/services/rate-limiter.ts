// Async so a shared store (Redis, Firestore) can replace the in-memory adapter
// without touching callers.
export type RateLimiter = {
  tryConsume: (key: string) => Promise<boolean>;
};

type InMemoryRateLimiter = RateLimiter & {
  trackedClientCount: () => number;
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
}: InMemoryRateLimiterOptions): InMemoryRateLimiter => {
  const hitsByKey = new Map<string, number[]>();
  let lastSweepTime = now();

  const recentHits = (key: string, currentTime: number) =>
    (hitsByKey.get(key) ?? []).filter(
      (hitTime) => currentTime - hitTime < windowMs,
    );

  // Without this, every client ever seen would stay in memory for the life of
  // the instance. Sweeping at most once per window keeps each call cheap.
  const evictIdleClients = (currentTime: number) => {
    if (currentTime - lastSweepTime < windowMs) return;
    lastSweepTime = currentTime;

    for (const [key, hits] of hitsByKey) {
      const newestHit = hits[hits.length - 1] ?? 0;
      if (currentTime - newestHit >= windowMs) hitsByKey.delete(key);
    }
  };

  const tryConsume = async (key: string) => {
    const currentTime = now();
    evictIdleClients(currentTime);
    const hits = recentHits(key, currentTime);
    const allowed = hits.length < limit;
    if (allowed) hits.push(currentTime);
    hitsByKey.set(key, hits);

    return allowed;
  };

  const trackedClientCount = () => hitsByKey.size;

  return { tryConsume, trackedClientCount };
};
