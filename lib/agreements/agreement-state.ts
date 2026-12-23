import type { Agreement } from "@/lib/types/models";

// ready: the client can sign. needs-price: an admin has to confirm the
// numbers first.
export type AgreementState = "signed" | "ready" | "needs-price";

// The terms say a quote is valid for 30 days.
const quoteValidityMs = 30 * 24 * 60 * 60 * 1000;

export const isQuoteExpired = (
  { pricedAt }: Pick<Agreement, "pricedAt">,
  now: Date,
) => now.getTime() - pricedAt.getTime() > quoteValidityMs;

export const agreementStateOf = (
  agreement: Agreement,
  now: Date,
): AgreementState => {
  if (agreement.signature) return "signed";
  return agreement.needsFinalPrice || isQuoteExpired(agreement, now)
    ? "needs-price"
    : "ready";
};
