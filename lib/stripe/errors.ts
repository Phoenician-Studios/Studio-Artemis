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
