// Also thrown for a payment on another project, so a stale page can't reach
// one it doesn't show.
export class ManualPaymentNotFoundError extends Error {
  constructor(id: string) {
    super(`No payment ${id} on this project.`);
    this.name = "ManualPaymentNotFoundError";
  }
}

// Stripe payments change only through the webhook.
export class StripePaymentReadOnlyError extends Error {
  constructor(id: string) {
    super(`Payment ${id} came from Stripe and can't be changed.`);
    this.name = "StripePaymentReadOnlyError";
  }
}
