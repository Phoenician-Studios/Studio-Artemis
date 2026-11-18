import "server-only";
import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";
import { createEntityCollection } from "@/lib/repositories/entity-collection";
import type { DemoGrant } from "@/lib/types/models";
import { demoGrantSchema } from "@/lib/validation/demo-access";

// Firestore matches at most 30 values in one `in` filter.
const maxInValues = 30;

const newestFirst = (grants: DemoGrant[]) =>
  grants.toSorted((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

const chunk = <Item>(items: readonly Item[], size: number): Item[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size),
  );

export const createDemoGrantsRepository = (db: Firestore) => {
  const grants = createEntityCollection(db, "demoGrants", demoGrantSchema);
  const { collection } = grants;

  const findByTokenHash = async (
    tokenHash: string,
  ): Promise<DemoGrant | undefined> => {
    const [grant] = await grants.list(
      collection.where("tokenHash", "==", tokenHash).limit(1),
    );
    return grant;
  };

  // A user holds a handful of grants at most, so they are sorted here rather
  // than with a composite index.
  const listByUid = async (uid: string) =>
    newestFirst(await grants.list(collection.where("uid", "==", uid)));

  const listByRequestIds = async (requestIds: readonly string[]) => {
    const batches = await Promise.all(
      chunk(requestIds, maxInValues).map((ids) =>
        grants.list(collection.where("requestId", "in", ids)),
      ),
    );
    return newestFirst(batches.flat());
  };

  // `update` skips the converter, so the value is validated here instead.
  const revoke = async (id: string, revokedAt: Date) => {
    await collection.doc(id).update({ revokedAt: z.date().parse(revokedAt) });
  };

  return {
    create: grants.create,
    findById: grants.findById,
    findByTokenHash,
    listByUid,
    listByRequestIds,
    revoke,
  };
};

export type DemoGrantsRepository = ReturnType<
  typeof createDemoGrantsRepository
>;
