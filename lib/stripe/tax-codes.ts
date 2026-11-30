// Each id was checked against Stripe's Tax Codes API; never write one from
// memory. The account's preset (txcd_10000000, generic electronic services)
// is what Stripe uses for anything left uncoded, and Stripe advises against
// it for US sales, so every product and inline price sets one of these.

// General - Services. Every line an admin bills (payment links, payment
// requests, custom monthly plans) is a service the studio performs; the app
// never sells or transfers software.
export const serviceTaxCode = "txcd_20030000";

// Website Hosting, for the catalog's hosting and care plans.
export const hostingTaxCode = "txcd_10701100";

// Artificial Intelligence as a Service (AIaaS) - Cloud Based - Business Use,
// for the catalog's AI assistant plan.
export const aiAssistantTaxCode = "txcd_10105002";

// The product_data of an inline Checkout price an admin billed.
export const serviceLineProductData = (name: string) => ({
  name,
  tax_code: serviceTaxCode,
});
