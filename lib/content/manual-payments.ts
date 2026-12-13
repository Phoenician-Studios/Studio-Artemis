import { manualPaymentCurrencies } from "@/lib/validation/payment";

// How a payment made outside Stripe is shown to the client and the admin.
export const recordedByStudioLabel = "Recorded by the studio";

// A manual payment's title when the admin left no note.
export const recordedPaymentDescription = "Payment recorded by the studio";

export const currencyOptions = manualPaymentCurrencies.map((id) => ({
  id,
  label: id.toUpperCase(),
}));

// Manual payments and recorded requests only ever hold offered currencies;
// the fallback just keeps a form's select valid.
export const offeredCurrencyOf = (currency: string) =>
  currencyOptions.find(({ id }) => id === currency)?.id ?? "usd";
