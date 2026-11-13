import { z } from "zod";

// The Firestore REST API wraps every field value in a typed object. Only the
// types this app stores are supported, so anything else fails loudly instead
// of being silently dropped or corrupted.
export type FirestoreValue =
  | { nullValue: null }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { timestampValue: string }
  | { stringValue: string }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: FirestoreFields } };

export type FirestoreFields = Record<string, FirestoreValue>;

export type DocumentData = Record<string, unknown>;

const firestoreValueSchema: z.ZodType<FirestoreValue> = z.lazy(() =>
  z.union([
    z.object({ nullValue: z.null() }),
    z.object({ booleanValue: z.boolean() }),
    z.object({ integerValue: z.string() }),
    z.object({ doubleValue: z.number() }),
    z.object({ timestampValue: z.string() }),
    z.object({ stringValue: z.string() }),
    z.object({
      arrayValue: z.object({
        values: z.array(firestoreValueSchema).optional(),
      }),
    }),
    z.object({
      mapValue: z.object({ fields: firestoreFieldsSchema.optional() }),
    }),
  ]),
);

export const firestoreFieldsSchema: z.ZodType<FirestoreFields> = z.lazy(() =>
  z.record(z.string(), firestoreValueSchema),
);

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" &&
  value !== null &&
  Object.getPrototypeOf(value) === Object.prototype;

const encodeNumber = (value: number, path: string): FirestoreValue => {
  if (!Number.isFinite(value)) {
    throw new TypeError(`Cannot store the non-finite number at "${path}".`);
  }
  // Matches the Admin SDK, so documents it wrote and documents we write agree.
  return Number.isSafeInteger(value)
    ? { integerValue: String(value) }
    : { doubleValue: value };
};

const encodeValue = (value: unknown, path: string): FirestoreValue => {
  if (value === null) return { nullValue: null };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "number") return encodeNumber(value, path);
  if (typeof value === "string") return { stringValue: value };
  if (value instanceof Date) return { timestampValue: value.toISOString() };
  if (Array.isArray(value)) {
    const values = value.map((item, index) =>
      encodeValue(item, `${path}[${index}]`),
    );
    return { arrayValue: values.length > 0 ? { values } : {} };
  }
  if (isPlainObject(value)) {
    return { mapValue: { fields: encodeFieldsAt(value, `${path}.`) } };
  }
  throw new TypeError(`Cannot store the ${typeof value} at "${path}".`);
};

const encodeFieldsAt = (data: DocumentData, prefix: string): FirestoreFields =>
  Object.fromEntries(
    Object.entries(data)
      .filter(([, value]) => value !== undefined)
      .map(([field, value]) => [field, encodeValue(value, prefix + field)]),
  );

export const encodeFields = (data: DocumentData): FirestoreFields =>
  encodeFieldsAt(data, "");

const decodeValue = (value: FirestoreValue): unknown => {
  if ("nullValue" in value) return null;
  if ("booleanValue" in value) return value.booleanValue;
  if ("integerValue" in value) return Number(value.integerValue);
  if ("doubleValue" in value) return value.doubleValue;
  if ("timestampValue" in value) return new Date(value.timestampValue);
  if ("stringValue" in value) return value.stringValue;
  if ("arrayValue" in value) {
    return (value.arrayValue.values ?? []).map(decodeValue);
  }
  return decodeParsedFields(value.mapValue.fields ?? {});
};

const decodeParsedFields = (fields: FirestoreFields): DocumentData =>
  Object.fromEntries(
    Object.entries(fields).map(([field, value]) => [field, decodeValue(value)]),
  );

// Takes the raw JSON from the API and validates it before decoding.
export const decodeFields = (fields: unknown): DocumentData => {
  const parsed = firestoreFieldsSchema.safeParse(fields);
  if (!parsed.success) {
    const [issue] = parsed.error.issues;
    throw new TypeError(
      `Unsupported Firestore value at "${issue?.path.join(".") ?? ""}".`,
    );
  }
  return decodeParsedFields(parsed.data);
};
