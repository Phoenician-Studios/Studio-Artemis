import "server-only";
import { createHash } from "node:crypto";
import type { RateLimitsRepository } from "@/lib/repositories/rate-limits-repository";

export type RateLimiter = {
  tryConsume: (key: string) => Promise<boolean>;
};

type RateLimiterOptions = {
  rateLimits: RateLimitsRepository;
  // Keeps limiters apart, since they share one collection.
  name: string;
  limit: number;
  windowMs: number;
  now?: () => Date;
};

// Keys are often IP addresses or phone numbers, so they aren't stored as is.
const documentId = (name: string, key: string) =>
  `${name}-${createHash("sha256").update(key).digest("hex")}`;

// Sliding window per key, shared by every server instance.
export const createRateLimiter = ({
  rateLimits,
  name,
  limit,
  windowMs,
  now = () => new Date(),
}: RateLimiterOptions): RateLimiter => ({
  tryConsume: (key) =>
    rateLimits.recordHit({
      id: documentId(name, key),
      limit,
      windowMs,
      at: now(),
    }),
});
