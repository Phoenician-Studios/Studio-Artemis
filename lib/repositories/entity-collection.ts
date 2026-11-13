import "server-only";
import type { z } from "zod";
import type {
  DocumentQuery,
  FirestoreClient,
  StoredDocument,
} from "@/lib/firebase/firestore-rest";
import type { WithId } from "@/lib/types/models";

type EntitySchema = z.ZodObject;

// Validates on both sides so bad data never lands in, or leaks out of, the
// database. Parsing also drops `id`, which lives in the document path.
export const createEntityCollection = <Schema extends EntitySchema>(
  db: FirestoreClient,
  collectionPath: string,
  schema: Schema,
) => {
  type Entity = WithId<z.output<Schema>>;

  const toEntity = ({ id, data }: StoredDocument): Entity => ({
    ...schema.parse(data),
    id,
  });

  const toStored = (entity: unknown) => schema.parse(entity);

  const findById = async (id: string): Promise<Entity | undefined> => {
    const data = await db.get(collectionPath, id);
    return data && toEntity({ id, data });
  };

  // A full overwrite, so replaying the same write (a webhook retry) is safe.
  const save = async (entity: Entity): Promise<void> => {
    await db.set(collectionPath, entity.id, toStored(entity));
  };

  // Reads and writes in one transaction, so two concurrent webhooks can't
  // both pass the check and let the older write land last.
  const replaceIf = (
    entity: Entity,
    shouldReplace: (stored: Entity | undefined) => boolean,
  ): Promise<boolean> =>
    db.runTransaction(async (transaction) => {
      const data = await transaction.get(collectionPath, entity.id);
      const stored = data && toEntity({ id: entity.id, data });
      if (!shouldReplace(stored)) return false;

      transaction.set(collectionPath, entity.id, toStored(entity));
      return true;
    });

  const create = async (data: z.input<Schema>): Promise<Entity> => {
    const entity: Entity = { ...schema.parse(data), id: db.newDocumentId() };
    await save(entity);
    return entity;
  };

  const list = async (query: DocumentQuery): Promise<Entity[]> =>
    (await db.query(collectionPath, query)).map(toEntity);

  // Field updates skip the schema, so callers validate the values first.
  const updateFields = (id: string, fields: Partial<z.output<Schema>>) =>
    db.update(collectionPath, id, fields);

  return { findById, save, replaceIf, create, list, updateFields };
};
