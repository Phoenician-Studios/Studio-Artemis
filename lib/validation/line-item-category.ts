import { z } from "zod";

// Alabama taxes transferred software, canned or custom, as tangible personal
// property, but not remotely accessed services or separately stated labor.
// So every billed line names what it is, and transfers are never folded into
// a service line. docs/billing/alabama-sales-tax.md has the reasoning.
const exemptServiceCategories = [
  "design",
  "programming",
  "deployment_training",
  "hosting",
  "saas_ai_assistant",
  "maintenance",
] as const;

const taxableDeliverableCategories = [
  "downloadable_template",
  "software_transfer",
] as const;

export const lineItemCategories = [
  ...exemptServiceCategories,
  ...taxableDeliverableCategories,
] as const;

export type LineItemCategory = (typeof lineItemCategories)[number];

export type TaxTreatment = "exempt_service" | "taxable_deliverable";

export const lineItemCategorySchema = z.enum(lineItemCategories);

export const isTaxableDeliverable = (category: LineItemCategory): boolean =>
  taxableDeliverableCategories.some((taxable) => taxable === category);

export const taxTreatmentOf = (category: LineItemCategory): TaxTreatment =>
  isTaxableDeliverable(category) ? "taxable_deliverable" : "exempt_service";

// What a monthly plan can bill for. A transfer happens once, and care plans
// must not sell downloadable upgrades, so neither repeats.
export const recurringLineItemCategories = [
  "hosting",
  "saas_ai_assistant",
  "maintenance",
  "programming",
] as const satisfies readonly LineItemCategory[];
