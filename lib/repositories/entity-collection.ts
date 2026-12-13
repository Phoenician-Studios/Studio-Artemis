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

const isPlainObject = (value: unknown): value is DocumentData =>
  typeof value === "object" &&
  value !== null &&
  Object.getPrototypeOf(value) === Object.prototype;

const mapFields = (
  data: DocumentData,
  mapValue: (value: unknown) => unknown,
): DocumentData =>
  Object.fromEntries(
    Object.entries(data).map(([field, value]) => [field, mapValue(value)]),
  );

// Firestore returns Timestamps where we wrote Dates; the schemas expect Dates.
// Walks nested objects and arrays, like a call's transcript entries.
const timestampToDate = (value: unknown): unknown => {
  if (value instanceof Timestamp) return value.toDate();
  if (Array.isArray(value)) return value.map(timestampToDate);
  return isPlainObject(value) ? mapFields(value, timestampToDate) : value;
};

const timestampsToDates = (data: DocumentData): DocumentData =>
  mapFields(data, timestampToDate);

// Firestore rejects `undefined`, so absent optional fields are left out, at
// any depth.
const withoutUndefinedFields = (data: DocumentData): DocumentData =>
  mapFields(
    Object.fromEntries(
      Object.entries(data).filter(([, value]) => value !== undefined),
    ),
    withoutUndefinedNested,
  );

const withoutUndefinedNested = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(withoutUndefinedNested);
  return isPlainObject(value) ? withoutUndefinedFields(value) : value;
};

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
  // both act on the same stored state and let the older write land last.
  // `change` gets undefined when there is no document yet, and returns
  // undefined to write nothing. Resolves to the written entity, if any.
  const upsert = (
    id: string,
    change: (stored: Entity | undefined) => Entity | undefined,
  ): Promise<Entity | undefined> =>
    db.runTransaction(async (transaction) => {
      const document = collection.doc(id);
      const changed = change((await transaction.get(document)).data());
      if (!changed) return undefined;

      transaction.set(document, changed);
      return changed;
    });

  const replaceIf = async (
    entity: Entity,
    shouldReplace: (stored: Entity | undefined) => boolean,
  ): Promise<boolean> => {
    const written = await upsert(entity.id, (stored) =>
      shouldReplace(stored) ? entity : undefined,
    );
    return written !== undefined;
  };

  // Like replaceIf, but the new entity is built from the stored one. `change`
  // returns undefined to leave the document as it is, and may throw to abort.
  // Resolves to the written entity, or undefined when nothing was written
  // (including when there is no document).
  const update = (
    id: string,
    change: (stored: Entity) => Entity | undefined,
  ): Promise<Entity | undefined> =>
    db.runTransaction(async (transaction) => {
      const document = collection.doc(id);
      const stored = (await transaction.get(document)).data();
      const changed = stored && change(stored);
      if (!changed) return undefined;

      transaction.set(document, changed);
      return changed;
    });

  // Read and deleted in one transaction, so the caller learns whether the
  // document was there.
  const remove = (id: string): Promise<boolean> =>
    db.runTransaction(async (transaction) => {
      const document = collection.doc(id);
      if (!(await transaction.get(document)).exists) return false;

      transaction.delete(document);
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

  return {
    collection,
    findById,
    save,
    upsert,
    replaceIf,
    update,
    remove,
    create,
    list,
  };
};
