import { z } from "zod";
import {
  decodeFields,
  encodeFields,
  type DocumentData,
  type FirestoreFields,
} from "@/lib/firebase/firestore-value";

// A Firestore client over the REST API. The Admin SDK's gRPC/protobuf stack
// generates code with `new Function`, which Cloudflare Workers forbid, so the
// server talks to Firestore with plain fetch instead. It covers exactly what
// the repositories need: point reads and writes, equality queries, and
// read-then-write transactions.

export type FieldScalar = string | number | boolean | null;

export type DocumentQuery = {
  where?: readonly { field: string; equals: FieldScalar }[];
  orderBy?: { field: string; direction: "asc" | "desc" };
  limit?: number;
};

export type StoredDocument = { id: string; data: DocumentData };

export type FirestoreTransaction = {
  get: (collection: string, id: string) => Promise<DocumentData | undefined>;
  set: (collection: string, id: string, data: DocumentData) => void;
};

export type FirestoreClient = ReturnType<typeof createFirestoreClient>;

type DocumentWrite = { update: { name: string; fields: FirestoreFields } };

type FirestoreClientOptions = {
  projectId: string;
  // https://firestore.googleapis.com, or http://<host> for the emulator.
  origin: string;
  // Returns the Authorization header value for each request.
  authorize: () => Promise<string>;
  fetch?: typeof globalThis.fetch;
};

export class FirestoreRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "FirestoreRequestError";
  }
}

const maxTransactionAttempts = 5;

const autoIdAlphabet =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

// Same shape as the Admin SDK's auto ids. The modulo bias over 62 symbols is
// irrelevant here: ids only need to be unique, not unguessable.
const newDocumentId = (): string =>
  Array.from(
    crypto.getRandomValues(new Uint8Array(20)),
    (byte) => autoIdAlphabet[byte % autoIdAlphabet.length],
  ).join("");

// Field paths are interpolated into update masks, so only plain identifiers
// are accepted; every schema field is one.
const assertSimpleFieldPath = (field: string): string => {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(field)) {
    throw new TypeError(`Unsupported Firestore field path "${field}".`);
  }
  return field;
};

const apiErrorSchema = z.object({
  error: z.object({
    status: z.string().optional(),
    message: z.string().optional(),
  }),
});

const documentFieldsSchema = z.object({ fields: z.unknown().optional() });

const documentSchema = documentFieldsSchema.extend({ name: z.string() });

const queryResponseSchema = z.array(
  z.object({ document: documentSchema.optional() }),
);

const transactionSchema = z.object({ transaction: z.string() });

const batchGetSchema = z.array(
  z.union([
    z.object({ found: documentSchema }),
    z.object({ missing: z.string() }),
  ]),
);

const toRequestError = async (
  response: Response,
): Promise<FirestoreRequestError> => {
  const body: unknown = await response.json().catch(() => undefined);
  const parsed = apiErrorSchema.safeParse(body);
  const code = parsed.data?.error.status ?? `HTTP_${response.status}`;
  const message = parsed.data?.error.message ?? response.statusText;
  return new FirestoreRequestError(
    response.status,
    code,
    `Firestore request failed (${code}): ${message}`,
  );
};

const lastPathSegment = (name: string): string =>
  decodeURIComponent(name.slice(name.lastIndexOf("/") + 1));

const toFilter = ({
  field,
  equals,
}: {
  field: string;
  equals: FieldScalar;
}) => ({
  fieldFilter: {
    field: { fieldPath: assertSimpleFieldPath(field) },
    op: "EQUAL",
    value: encodeFields({ value: equals }).value,
  },
});

const toStructuredQuery = (collection: string, query: DocumentQuery) => {
  const filters = (query.where ?? []).map(toFilter);
  const [onlyFilter] = filters;
  return {
    from: [{ collectionId: collection }],
    ...(filters.length === 1 && onlyFilter ? { where: onlyFilter } : {}),
    ...(filters.length > 1
      ? { where: { compositeFilter: { op: "AND", filters } } }
      : {}),
    ...(query.orderBy
      ? {
          orderBy: [
            {
              field: { fieldPath: assertSimpleFieldPath(query.orderBy.field) },
              direction:
                query.orderBy.direction === "desc" ? "DESCENDING" : "ASCENDING",
            },
          ],
        }
      : {}),
    ...(query.limit === undefined ? {} : { limit: query.limit }),
  };
};

export const createFirestoreClient = ({
  projectId,
  origin,
  authorize,
  fetch = globalThis.fetch,
}: FirestoreClientOptions) => {
  const databaseName = `projects/${projectId}/databases/(default)`;
  const documentsUrl = `${origin}/v1/${databaseName}/documents`;

  const documentName = (collection: string, id: string) =>
    `${databaseName}/documents/${collection}/${encodeURIComponent(id)}`;

  const documentUrl = (collection: string, id: string) =>
    `${documentsUrl}/${collection}/${encodeURIComponent(id)}`;

  const send = async (url: string, init: RequestInit = {}) => {
    const response = await fetch(url, {
      ...init,
      headers: {
        authorization: await authorize(),
        "content-type": "application/json",
      },
    });
    if (!response.ok) throw await toRequestError(response);
    return response;
  };

  const sendJson = async (url: string, method: string, body: unknown) =>
    (await send(url, { method, body: JSON.stringify(body) })).json();

  const getAt = async (url: string): Promise<DocumentData | undefined> => {
    try {
      const document = documentFieldsSchema.parse(
        await (await send(url)).json(),
      );
      return decodeFields(document.fields ?? {});
    } catch (error) {
      if (error instanceof FirestoreRequestError && error.status === 404) {
        return undefined;
      }
      throw error;
    }
  };

  const get = (collection: string, id: string) =>
    getAt(documentUrl(collection, id));

  // PATCH without an update mask replaces the whole document.
  const set = async (collection: string, id: string, data: DocumentData) => {
    await sendJson(documentUrl(collection, id), "PATCH", {
      fields: encodeFields(data),
    });
  };

  // Like the Admin SDK's `update`: fails with NOT_FOUND on a missing document.
  const update = async (collection: string, id: string, data: DocumentData) => {
    const params = new URLSearchParams({ "currentDocument.exists": "true" });
    Object.keys(data).forEach((field) =>
      params.append("updateMask.fieldPaths", assertSimpleFieldPath(field)),
    );
    await sendJson(`${documentUrl(collection, id)}?${params}`, "PATCH", {
      fields: encodeFields(data),
    });
  };

  const query = async (
    collection: string,
    documentQuery: DocumentQuery,
  ): Promise<StoredDocument[]> => {
    const results = queryResponseSchema.parse(
      await sendJson(`${documentsUrl}:runQuery`, "POST", {
        structuredQuery: toStructuredQuery(collection, documentQuery),
      }),
    );
    return results.flatMap(({ document }) =>
      document
        ? [
            {
              id: lastPathSegment(document.name),
              data: decodeFields(document.fields ?? {}),
            },
          ]
        : [],
    );
  };

  const attemptTransaction = async <Result>(
    work: (transaction: FirestoreTransaction) => Promise<Result>,
  ): Promise<Result> => {
    const { transaction } = transactionSchema.parse(
      await sendJson(`${documentsUrl}:beginTransaction`, "POST", {}),
    );
    const writes: DocumentWrite[] = [];
    const handle: FirestoreTransaction = {
      // batchGet, like the Admin SDK: the emulator never answers a plain
      // GET that carries a transaction.
      get: async (collection, id) => {
        const [result] = batchGetSchema.parse(
          await sendJson(`${documentsUrl}:batchGet`, "POST", {
            transaction,
            documents: [documentName(collection, id)],
          }),
        );
        return result && "found" in result
          ? decodeFields(result.found.fields ?? {})
          : undefined;
      },
      set: (collection, id, data) => {
        writes.push({
          update: {
            name: documentName(collection, id),
            fields: encodeFields(data),
          },
        });
      },
    };

    let result: Result;
    try {
      result = await work(handle);
    } catch (error) {
      // Best effort: an abandoned transaction expires on its own, and the
      // caller needs the original error, not the rollback's.
      await sendJson(`${documentsUrl}:rollback`, "POST", { transaction }).catch(
        () => undefined,
      );
      throw error;
    }
    await sendJson(`${documentsUrl}:commit`, "POST", { transaction, writes });
    return result;
  };

  // Firestore aborts a transaction that loses a race; retrying re-reads the
  // fresh data, which is what the Admin SDK's runTransaction does.
  const runTransaction = async <Result>(
    work: (transaction: FirestoreTransaction) => Promise<Result>,
  ): Promise<Result> => {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await attemptTransaction(work);
      } catch (error) {
        const lostRace =
          error instanceof FirestoreRequestError && error.code === "ABORTED";
        if (!lostRace || attempt >= maxTransactionAttempts) throw error;
      }
    }
  };

  return { newDocumentId, get, set, update, query, runTransaction };
};
