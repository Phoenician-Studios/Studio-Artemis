import { z } from "zod";
import { projectRequestStatuses } from "@/lib/validation/project-request";

export const requestStatusSchema = z.enum(projectRequestStatuses);

// An unknown or missing filter in the URL shows every request.
export const requestStatusFilterSchema = requestStatusSchema
  .optional()
  .catch(undefined);

// Firestore ids can't contain "/" or be "." or "..", and an id from the URL
// becomes a document path.
export const requestIdSchema = z
  .string()
  .min(1)
  .max(1500)
  .refine((id) => !id.includes("/") && id !== "." && id !== "..");
