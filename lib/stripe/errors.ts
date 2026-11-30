export class StripeNotConfiguredError extends Error {
  constructor(variable: string) {
    super(
      `${variable} is not set, so billing is unavailable. Add it to the environment (see .env.example).`,
    );
    this.name = "StripeNotConfiguredError";
  }
}

export class CatalogPriceMissingError extends Error {
  constructor(lookupKeys: readonly string[]) {
    super(
      `No active Stripe price for ${lookupKeys.join(", ")}. Run \`npm run stripe:seed\` against this Stripe account.`,
    );
    this.name = "CatalogPriceMissingError";
  }
}

export class WebhookSignatureError extends Error {
  constructor() {
    super("The Stripe webhook signature is missing or invalid.");
    this.name = "WebhookSignatureError";
  }
}

// Checkout finished but its webhook hasn't landed yet: starting another one
// could charge the client twice.
export class CheckoutAlreadyCompletedError extends Error {
  constructor(sessionId: string) {
    super(`Checkout Session ${sessionId} has already completed.`);
    this.name = "CheckoutAlreadyCompletedError";
  }
}

// Alabama taxes a software transfer or template download; billing one with
// Stripe Tax off would charge the client no tax the studio then owes.
export class TaxCollectionOffError extends Error {
  constructor() {
    super(
      "This link includes a taxable deliverable, but Stripe Tax is off. Turn on STRIPE_AUTOMATIC_TAX (after adding the Alabama registration in Stripe) or bill only services.",
    );
    this.name = "TaxCollectionOffError";
  }
}
