import { z } from "zod";

// Firestore's rules for a document id. Ids from a URL are checked first, so a
// crafted one is a plain "not found" instead of a Firestore error.
const documentIdSchema = z
  .string()
  .min(1)
  .refine((id) => new TextEncoder().encode(id).length <= 1500)
  .refine((id) => !id.includes("/"))
  .refine((id) => id !== "." && id !== "..")
  .refine((id) => !/^__.*__$/.test(id));

export const isDocumentId = (id: string): boolean =>
  documentIdSchema.safeParse(id).success;
