import { z } from "zod";
import { isDocumentId } from "@/lib/validation/document-id";
import { projectRequestStatuses } from "@/lib/validation/project-request";

export { deliveryStatusSchema } from "@/lib/validation/project-request";

export const requestStatusSchema = z.enum(projectRequestStatuses);

// An unknown or missing filter in the URL shows every request.
export const requestStatusFilterSchema = requestStatusSchema
  .optional()
  .catch(undefined);

// An id from the URL becomes a document path, so it must be a valid one.
export const documentIdSchema = z.string().refine(isDocumentId);

export const requestIdSchema = documentIdSchema;

// Users are keyed by their Firebase Auth uid.
export const clientIdSchema = documentIdSchema;

// Subscriptions are keyed by their Stripe id.
export const subscriptionIdSchema = documentIdSchema;

// Payment requests are keyed by Firestore's generated ids.
export const paymentRequestIdSchema = documentIdSchema;

// Subscription requests are keyed by Firestore's generated ids too.
export const subscriptionRequestIdSchema = documentIdSchema;

// So are work items.
export const workItemIdSchema = documentIdSchema;

// Payments are keyed by their Stripe id, or Firestore's for manual ones.
export const paymentIdSchema = documentIdSchema;

// Firebase Auth keeps emails lowercase, so the lookup matches however the
// admin typed it.
export const accountEmailSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Enter a valid email address.")),
});

export type AccountEmailInput = z.input<typeof accountEmailSchema>;

export type AccountEmail = z.output<typeof accountEmailSchema>;
