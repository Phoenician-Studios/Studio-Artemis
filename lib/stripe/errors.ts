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

// The service changed since the client's page loaded, for example in another
// tab, so what they just asked for no longer matches it.
export class ServiceChangedError extends Error {
  constructor(subscriptionId: string) {
    super(`Subscription ${subscriptionId} has changed in the meantime.`);
    this.name = "ServiceChangedError";
  }
}

// The end was scheduled by the studio, or the service has already stopped, so
// the client can't take it back.
export class CancellationNotReversibleError extends Error {
  constructor(subscriptionId: string) {
    super(`The end of subscription ${subscriptionId} can't be undone.`);
    this.name = "CancellationNotReversibleError";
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
