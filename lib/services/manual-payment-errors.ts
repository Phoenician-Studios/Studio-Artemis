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

// A payment recorded with a payment request follows that request, so it
// changes only by editing the request.
export class RequestPaymentReadOnlyError extends Error {
  constructor(id: string) {
    super(`Payment ${id} belongs to a payment request; edit the request.`);
    this.name = "RequestPaymentReadOnlyError";
  }
}

export type StripeReferenceRefusal =
  "missing" | "unpaid" | "refunded" | "no-receipt" | "other-customer" | "taken";

// A Stripe invoice or payment ID that can't be linked to a recorded payment.
// `taken` means another payment in the app, the webhook's own or one the
// studio linked, already stands for it.
export class StripeReferenceRefusedError extends Error {
  constructor(
    reference: string,
    readonly reason: StripeReferenceRefusal,
  ) {
    super(`Stripe ID ${reference} can't be linked: ${reason}.`);
    this.name = "StripeReferenceRefusedError";
  }
}
