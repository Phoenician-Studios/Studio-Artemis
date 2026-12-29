import "server-only";
import type { Firestore } from "firebase-admin/firestore";
import { createEntityCollection } from "@/lib/repositories/entity-collection";
import { rateLimitSchema } from "@/lib/validation/rate-limit";

// Enough to outpace new keys, since each new key clears up to this many.
const expiredBatchSize = 10;

export type RecordHit = {
  id: string;
  limit: number;
  windowMs: number;
  at: Date;
};

export const createRateLimitsRepository = (db: Firestore) => {
  const { collection, upsert } = createEntityCollection(
    db,
    "rateLimits",
    rateLimitSchema,
  );

  // The precondition spares a document that was used again after it was read.
  const deleteExpired = async (at: Date) => {
    const expired = await collection
      .where("expiresAt", "<=", at)
      .limit(expiredBatchSize)
      .get();
    await Promise.allSettled(
      expired.docs.map(({ ref, updateTime }) =>
        ref.delete({ lastUpdateTime: updateTime }),
      ),
    );
  };

  // Adds a hit unless the window already holds `limit` of them, in one
  // transaction, so every server instance counts against the same total.
  const recordHit = async ({
    id,
    limit,
    windowMs,
    at,
  }: RecordHit): Promise<boolean> => {
    let isNewKey = false;
    const written = await upsert(id, (stored) => {
      isNewKey = !stored;
      const recentHits = (stored?.hits ?? []).filter(
        (hit) => at.getTime() - hit.getTime() < windowMs,
      );
      if (recentHits.length >= limit) return undefined;
      return {
        id,
        hits: [...recentHits, at],
        expiresAt: new Date(at.getTime() + windowMs),
      };
    });

    if (isNewKey) {
      // Housekeeping must never turn an allowed request away.
      await deleteExpired(at).catch((error) =>
        console.error("Deleting expired rate limits failed.", error),
      );
    }
    return written !== undefined;
  };

  return { recordHit };
};

export type RateLimitsRepository = ReturnType<
  typeof createRateLimitsRepository
>;
