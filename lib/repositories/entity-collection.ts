import "server-only";
import {
  Timestamp,
  type DocumentData,
  type Firestore,
  type FirestoreDataConverter,
  type Query,
  type QueryDocumentSnapshot,
} from "firebase-admin/firestore";
import type { z } from "zod";
import type { WithId } from "@/lib/types/models";

type EntitySchema = z.ZodObject;

// Firestore returns Timestamps where we wrote Dates; the schemas expect Dates.
// Top-level fields only: no schema nests dates.
const timestampsToDates = (data: DocumentData): DocumentData =>
  Object.fromEntries(
    Object.entries(data).map(([field, value]) => [
      field,
      value instanceof Timestamp ? value.toDate() : value,
    ]),
  );

// Firestore rejects `undefined`, so absent optional fields are left out.
const withoutUndefinedFields = (data: DocumentData): DocumentData =>
  Object.fromEntries(
    Object.entries(data).filter(([, value]) => value !== undefined),
  );

// Validates on both sides so bad data never lands in, or leaks out of, the
// database. Parsing also drops `id`, which lives in the document path.
const createEntityConverter = <Schema extends EntitySchema>(
  schema: Schema,
): FirestoreDataConverter<WithId<z.output<Schema>>, DocumentData> => ({
  toFirestore: (entity: unknown) =>
    withoutUndefinedFields(schema.parse(entity)),
  fromFirestore: (snapshot: QueryDocumentSnapshot) => ({
    ...schema.parse(timestampsToDates(snapshot.data())),
    id: snapshot.id,
  }),
});

export const createEntityCollection = <Schema extends EntitySchema>(
  db: Firestore,
  collectionPath: string,
  schema: Schema,
) => {
  type Entity = WithId<z.output<Schema>>;

  const collection = db
    .collection(collectionPath)
    .withConverter(createEntityConverter(schema));

  const findById = async (id: string): Promise<Entity | undefined> => {
    const snapshot = await collection.doc(id).get();
    return snapshot.data();
  };

  // A full overwrite, so replaying the same write (a webhook retry) is safe.
  const save = async (entity: Entity): Promise<void> => {
    await collection.doc(entity.id).set(entity);
  };

  // Reads and writes in one transaction, so two concurrent webhooks can't
  // both pass the check and let the older write land last.
  const replaceIf = (
    entity: Entity,
    shouldReplace: (stored: Entity | undefined) => boolean,
  ): Promise<boolean> =>
    db.runTransaction(async (transaction) => {
      const document = collection.doc(entity.id);
      const stored = (await transaction.get(document)).data();
      if (!shouldReplace(stored)) return false;

      transaction.set(document, entity);
      return true;
    });

  const create = async (data: z.input<Schema>): Promise<Entity> => {
    const document = collection.doc();
    const entity: Entity = { ...schema.parse(data), id: document.id };
    await document.set(entity);
    return entity;
  };

  const list = async (query: Query<Entity>): Promise<Entity[]> => {
    const snapshot = await query.get();
    return snapshot.docs.map((document) => document.data());
  };

  return { collection, findById, save, replaceIf, create, list };
};
