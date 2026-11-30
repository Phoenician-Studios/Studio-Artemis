import type { ProjectOption } from "@/lib/content/project-request-options";
import {
  lineItemCategories,
  recurringLineItemCategories,
  type LineItemCategory,
} from "@/lib/validation/line-item-category";

const lineItemCategoryLabels: Record<LineItemCategory, string> = {
  design: "Design (discovery, UI/UX)",
  programming: "Custom engineering & programming",
  deployment_training: "Deployment & training",
  hosting: "Managed hosting",
  saas_ai_assistant: "AI assistant service (hosted)",
  maintenance: "Care & maintenance (optional)",
  downloadable_template: "Template download (taxable)",
  software_transfer: "Source code or app file transfer (taxable)",
};

const toOption = (id: LineItemCategory): ProjectOption<LineItemCategory> => ({
  id,
  label: lineItemCategoryLabels[id],
});

export const lineItemCategoryOptions: readonly ProjectOption<LineItemCategory>[] =
  lineItemCategories.map(toOption);

export const recurringLineItemCategoryOptions: readonly ProjectOption<LineItemCategory>[] =
  recurringLineItemCategories.map(toOption);

export const lineItemCategoryLabel = (category: LineItemCategory) =>
  lineItemCategoryLabels[category];

export type SowPhaseLine = {
  category: LineItemCategory;
  description: string;
};

// The standard SOW split for a commissioned build (web app or mobile app):
// labor phases stated separately, so no line reads as a software sale. A
// transfer of source code or binaries, when the client self-hosts, is added
// as its own line.
export const sowPhaseLines: readonly SowPhaseLine[] = [
  { category: "design", description: "Discovery & UI/UX Design" },
  { category: "programming", description: "Custom Engineering & Programming" },
  { category: "programming", description: "API Integration" },
  { category: "deployment_training", description: "Deployment & Training" },
];

const managedServiceNote =
  "Provided as a managed service we host and run for you. No software is transferred.";

const managedServiceCategories: readonly LineItemCategory[] = [
  "hosting",
  "saas_ai_assistant",
];

// Shown under the line on Checkout, receipts and invoices, so the record
// says the client accessed a service rather than received software.
export const managedServiceNoteFor = (
  category: LineItemCategory,
): string | undefined =>
  managedServiceCategories.includes(category) ? managedServiceNote : undefined;
