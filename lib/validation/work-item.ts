import { z } from "zod";

export const workItemPriorities = ["quick_win", "next", "later"] as const;

export const workItemKinds = ["feature", "bug", "content", "other"] as const;

// In workflow order, which is also the order filters and pickers show.
export const workItemStatuses = [
  "to_do",
  "in_progress",
  "blocked",
  "in_review",
  "done",
  "wont_do",
] as const;

export const workItemSources = ["portal", "admin", "import"] as const;

export const maxWorkItemWhereLength = 120;
export const maxWorkItemChangeLength = 2000;
export const maxWorkItemDoneWhenLength = 1000;

// Also Firestore's limit for one batched write, so an import lands whole.
export const maxWorkItemImportRows = 500;

const workItemOrderSchema = z.number().int().min(1);

const requiredText = (maxLength: number) =>
  z.string().trim().min(1).max(maxLength);

const whereSchema = requiredText(maxWorkItemWhereLength);
const changeSchema = requiredText(maxWorkItemChangeLength);

const isBlank = (value: unknown) =>
  typeof value === "string" && value.trim() === "";

const blankToUndefined = (value: unknown) =>
  isBlank(value) ? undefined : value;

// Forms and sheets send an empty string for "no check"; the item stores none.
const optionalDoneWhenSchema = z.preprocess(
  blankToUndefined,
  requiredText(maxWorkItemDoneWhenLength).optional(),
);

const prioritySchema = z.enum(workItemPriorities);
const kindSchema = z.enum(workItemKinds);
const statusSchema = z.enum(workItemStatuses);

export const workItemSchema = z.object({
  // The client the item belongs to, whoever created it.
  uid: z.string().min(1),
  order: workItemOrderSchema,
  priority: prioritySchema,
  kind: kindSchema,
  status: statusSchema,
  where: whereSchema,
  change: changeSchema,
  doneWhen: requiredText(maxWorkItemDoneWhenLength).optional(),
  source: z.enum(workItemSources),
  // Shared by every item from one uploaded file.
  importId: z.string().min(1).optional(),
  createdBy: z.string().min(1),
  createdAt: z.date(),
  updatedAt: z.date(),
});

// What a client sends from the portal. Only admins set status, so any status
// in the form data is dropped.
export const workItemInputSchema = z.object({
  where: whereSchema,
  change: changeSchema,
  doneWhen: optionalDoneWhenSchema,
  kind: kindSchema,
  priority: prioritySchema,
});

export const adminWorkItemInputSchema = workItemInputSchema.extend({
  status: statusSchema.default("to_do"),
});

// Null clears the done-when check; undefined leaves it as it is.
const doneWhenChangeSchema = z.preprocess(
  (value) => (isBlank(value) ? null : value),
  requiredText(maxWorkItemDoneWhenLength).nullable(),
);

const hasAnyChange = (changes: Record<string, unknown>) =>
  Object.values(changes).some((value) => value !== undefined);

export const workItemUpdateSchema = z
  .object({
    priority: prioritySchema.optional(),
    kind: kindSchema.optional(),
    status: statusSchema.optional(),
    order: workItemOrderSchema.optional(),
    where: whereSchema.optional(),
    change: changeSchema.optional(),
    doneWhen: doneWhenChangeSchema.optional(),
  })
  .refine(hasAnyChange, { error: "Change at least one field." });

// One normalized sheet row, as the importer hands it to the service. A row
// without an order is appended after the client's current list.
export const workItemImportRowSchema = z.object({
  order: workItemOrderSchema.optional(),
  priority: prioritySchema,
  kind: kindSchema,
  status: statusSchema,
  where: whereSchema,
  change: changeSchema,
  doneWhen: optionalDoneWhenSchema,
});

export const workItemImportRowsSchema = z
  .array(workItemImportRowSchema)
  .min(1)
  .max(maxWorkItemImportRows);
