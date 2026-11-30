import { managedServiceNoteFor } from "@/lib/content/line-item-categories";
import {
  taxTreatmentOf,
  type LineItemCategory,
} from "@/lib/validation/line-item-category";

// Each id was checked against Stripe's Tax Codes API; never write one from
// memory. The account's preset (txcd_10000000, generic electronic services)
// is what Stripe uses for anything left uncoded, and Stripe advises against
// it for US sales, so every product and inline price sets one of these.
// Stripe has no code for custom programming labor; Technical Support
// Services is its labor-only code for configuring and modifying software.
const taxCodes: Record<LineItemCategory, string> = {
  // Website Design
  design: "txcd_10701200",
  // Technical Support Services (labor only)
  programming: "txcd_20060017",
  deployment_training: "txcd_20060017",
  // Website Hosting
  hosting: "txcd_10701100",
  // Artificial Intelligence as a Service (AIaaS) - Cloud Based - Business Use
  saas_ai_assistant: "txcd_10105002",
  // Software Maintenance Agreement - Optional, Custom, Services Only
  maintenance: "txcd_37071011",
  // Downloadable Software - business use (prewritten)
  downloadable_template: "txcd_10202003",
  // Downloadable Software - custom - business use
  software_transfer: "txcd_10203001",
};

export const taxCodeFor = (category: LineItemCategory): string =>
  taxCodes[category];

// Stripe metadata keys are snake_case so they read the same in the
// dashboard, Sigma and exports.
export const lineItemMetadataFor = (category: LineItemCategory) => ({
  tax_category: category,
  tax_treatment: taxTreatmentOf(category),
});

// The product_data of an inline Checkout price: the line's name, its tax
// code, and the managed-service note where one applies.
export const lineItemProductData = (
  category: LineItemCategory,
  name: string,
) => {
  const note = managedServiceNoteFor(category);
  return {
    name,
    ...(note && { description: note }),
    tax_code: taxCodeFor(category),
    metadata: lineItemMetadataFor(category),
  };
};
