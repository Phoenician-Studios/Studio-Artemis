import { z } from "zod";
import { amountInCentsSchema } from "@/lib/validation/dollar-amount";

const agreementLineSchema = z.object({
  // Short enough to bill with "(50% deposit)" after it.
  name: z.string().min(1).max(100),
  // Smallest currency unit (cents).
  amount: z.number().int().positive(),
});

const agreementListItemSchema = z.object({
  lead: z.string().optional(),
  text: z.string(),
});

const agreementBlockSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("paragraph"), text: z.string() }),
  z.object({
    kind: z.literal("list"),
    items: z.array(agreementListItemSchema),
  }),
]);

export const agreementDocumentSchema = z.object({
  title: z.string().min(1),
  sections: z.array(
    z.object({
      heading: z.string().min(1),
      blocks: z.array(agreementBlockSchema),
    }),
  ),
});

export const maxSignatureNameLength = 120;

const signatureNameSchema = z
  .string()
  .trim()
  .min(2, { error: "Type your full name." })
  .max(maxSignatureNameLength);

const signatureSchema = z.object({
  name: signatureNameSchema,
  email: z.email(),
  uid: z.string().min(1),
  signedAt: z.date(),
  // The words as signed, so a later change to our wording or prices can't
  // alter what the client agreed to.
  document: agreementDocumentSchema,
});

// Drafted from the calculator's picks and kept on the project request.
export const agreementSchema = z.object({
  scope: z
    .array(z.object({ name: z.string().min(1), details: z.string().min(1) }))
    .min(1),
  includesWebsite: z.boolean(),
  oneTimeLines: z.array(agreementLineSchema).min(1),
  monthlyLines: z.array(agreementLineSchema),
  // True while a line is only a "from" price.
  needsFinalPrice: z.boolean(),
  // When the prices were quoted, or last confirmed by an admin.
  pricedAt: z.date(),
  signature: signatureSchema.optional(),
});

// What the client sends to sign. The version names the exact wording they
// read, so nobody signs a page that changed under them.
export const signAgreementSchema = z.object({
  name: signatureNameSchema,
  agreed: z.literal(true, { error: "Tick the box to agree." }),
  version: z.string().min(1),
});

const finalAmountSchema = z.object({ amount: amountInCentsSchema });

// One amount for each line, in the agreement's own order. Wrapped in objects
// because react-hook-form's field names need a key.
export const agreementPricesSchema = z.object({
  oneTime: z.array(finalAmountSchema).min(1),
  monthly: z.array(finalAmountSchema),
});
