import { z } from "zod";
import { clientIdSchema } from "@/lib/validation/admin";
import { pastOrTodaySchema } from "@/lib/validation/past-day";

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

// Statuses the studio still has to act on; the admin list shows these first.
export const openWorkItemStatuses: readonly (typeof workItemStatuses)[number][] =
  workItemStatuses.filter(
    (status) => status !== "done" && status !== "wont_do",
  );

// "open" and "all" group statuses; any other filter is one status.
export const workItemStatusFilters = [
  "open",
  "all",
  ...workItemStatuses,
] as const;

export const maxWorkItemWhereLength = 120;
export const maxWorkItemChangeLength = 2000;
export const maxWorkItemDoneWhenLength = 1000;

// Also Firestore's limit for one batched write, so an import lands whole.
export const maxWorkItemImportRows = 500;

const workItemOrderSchema = z.number().int().min(1);

const tooLongMessage = (maxLength: number) =>
  `Use ${maxLength.toLocaleString("en-US")} characters or fewer.`;

const requiredText = (maxLength: number, missingMessage: string) =>
  z
    .string({ error: missingMessage })
    .trim()
    .min(1, { error: missingMessage })
    .max(maxLength, { error: tooLongMessage(maxLength) });

const whereSchema = requiredText(
  maxWorkItemWhereLength,
  "Say where on your site this goes.",
);
const changeSchema = requiredText(
  maxWorkItemChangeLength,
  "Describe the change.",
);
const doneWhenSchema = requiredText(
  maxWorkItemDoneWhenLength,
  "Say when this is done, or leave it blank.",
);

const isBlank = (value: unknown) =>
  typeof value === "string" && value.trim() === "";

const blankToUndefined = (value: unknown) =>
  isBlank(value) ? undefined : value;

// Forms and sheets send an empty string for "no check"; the item stores none.
const optionalDoneWhenSchema = z.preprocess(
  blankToUndefined,
  doneWhenSchema.optional(),
);

const prioritySchema = z.enum(workItemPriorities, {
  error: "Choose a priority.",
});
const kindSchema = z.enum(workItemKinds, { error: "Choose a type." });
const statusSchema = z.enum(workItemStatuses, { error: "Choose a status." });

export const workItemSchema = z.object({
  // The client the item belongs to, whoever created it.
  uid: z.string().min(1),
  order: workItemOrderSchema,
  priority: prioritySchema,
  kind: kindSchema,
  status: statusSchema,
  where: whereSchema,
  change: changeSchema,
  doneWhen: doneWhenSchema.optional(),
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

// Admins back-fill past work by dating it; without a date it's dated now.
export const adminWorkItemInputSchema = workItemInputSchema.extend({
  status: statusSchema.default("to_do"),
  createdAt: pastOrTodaySchema.optional(),
});

// Null clears the done-when check; undefined leaves it as it is.
const doneWhenChangeSchema = z.preprocess(
  (value) => (isBlank(value) ? null : value),
  doneWhenSchema.nullable(),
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
    // The day the item is dated; the service keeps the time within it.
    createdAt: z.date().optional(),
  })
  .refine(hasAnyChange, { error: "Change at least one field." });

export const workItemStatusChangeSchema = z.object({ status: statusSchema });

const orderMessage = "Enter a whole number from 1, like 3.";

// Admins type the order into a text field; the pattern only lets whole
// numbers through.
const orderTextSchema = z
  .string({ error: orderMessage })
  .trim()
  .regex(/^\d+$/, { error: orderMessage })
  .transform(Number)
  .pipe(z.number().min(1, { error: orderMessage }));

// The admin's edit form: every field at once, so a cleared done-when check
// is sent as blank and stored as none. The client isn't among them, so an
// item, billed or not, stays on the list it was added to.
export const workItemEditSchema = workItemInputSchema.extend({
  doneWhen: doneWhenChangeSchema,
  status: statusSchema,
  order: orderTextSchema,
  createdAt: pastOrTodaySchema,
});

// Filters from the admin list's URL. Anything unknown falls back to every
// client's open items.
export const workItemFiltersSchema = z.object({
  client: clientIdSchema.optional().catch(undefined),
  status: z.enum(workItemStatusFilters).catch("open"),
});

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

// The uploaded sheet from the import dialog. Its name and size are checked
// before it is read.
export const workItemSheetUploadSchema = z.object({
  file: z.file({ error: "Choose a .csv or .xlsx file." }),
});
