import "server-only";
import type { Firestore } from "firebase-admin/firestore";
import { createEntityCollection } from "@/lib/repositories/entity-collection";
import type { WorkItem, WorkItemData } from "@/lib/types/models";
import { workItemSchema } from "@/lib/validation/work-item";

export const createWorkItemsRepository = (db: Firestore) => {
  const workItems = createEntityCollection(db, "workItems", workItemSchema);
  const { collection } = workItems;

  // One batch, so an import lands whole or not at all. Imports are capped at
  // Firestore's 500 writes per batch. Each item is parsed before anything is
  // written, so a bad row fails the batch rather than half of it.
  const createMany = async (
    items: readonly WorkItemData[],
  ): Promise<WorkItem[]> => {
    const batch = db.batch();
    const created = items.map((item) => {
      const document = collection.doc();
      const entity: WorkItem = {
        ...workItemSchema.parse(item),
        id: document.id,
      };
      batch.set(document, entity);
      return entity;
    });
    await batch.commit();
    return created;
  };

  // Items created at the same moment can share an order, so the older one
  // shows first.
  const listByUid = (uid: string) =>
    workItems.list(
      collection
        .where("uid", "==", uid)
        .orderBy("order", "asc")
        .orderBy("createdAt", "asc"),
    );

  // 0 for a client with no items, so the first one gets order 1.
  const maxOrderByUid = async (uid: string): Promise<number> => {
    const [last] = await workItems.list(
      collection.where("uid", "==", uid).orderBy("order", "desc").limit(1),
    );
    return last?.order ?? 0;
  };

  // Read in parallel, as a payment request bills only a few. Missing items come
  // back undefined, in place.
  const findByIds = (
    ids: readonly string[],
  ): Promise<(WorkItem | undefined)[]> =>
    Promise.all(ids.map((id) => workItems.findById(id)));

  const listAll = () => workItems.list(collection.orderBy("updatedAt", "desc"));

  // Read and deleted in one transaction, so the caller learns whether the
  // item was there.
  const remove = (id: string): Promise<boolean> =>
    db.runTransaction(async (transaction) => {
      const document = collection.doc(id);
      if (!(await transaction.get(document)).exists) return false;

      transaction.delete(document);
      return true;
    });

  return {
    create: workItems.create,
    createMany,
    findById: workItems.findById,
    findByIds,
    update: workItems.update,
    delete: remove,
    listByUid,
    maxOrderByUid,
    listAll,
  };
};

export type WorkItemsRepository = ReturnType<typeof createWorkItemsRepository>;
