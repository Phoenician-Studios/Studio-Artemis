// Stripe holds this request's amount, status and dates, so only its note and
// project link can change.
export class StripeRequestReadOnlyError extends Error {
  constructor(id: string) {
    super(
      `Request ${id} is backed by Stripe; only its note and project change.`,
    );
    this.name = "StripeRequestReadOnlyError";
  }
}

// A plan's subscription and invoices take their project from Stripe's
// metadata, so once Stripe holds the plan, moving the request would leave
// its money on the old project.
export class StripePlanProjectLockedError extends Error {
  constructor(id: string) {
    super(`Plan request ${id} is backed by Stripe; its project can't change.`);
    this.name = "StripePlanProjectLockedError";
  }
}

// The client opened or finished a Checkout for the request, so changing what
// it charges could bill them an amount the request no longer shows.
export class RequestCheckoutStartedError extends Error {
  constructor(id: string) {
    super(`The client has started a Checkout for request ${id}.`);
    this.name = "RequestCheckoutStartedError";
  }
}

// Stripe couldn't say whether a Checkout is open, so the charge stays as it is.
export class RequestCheckoutUnknownError extends Error {
  constructor(id: string, options?: ErrorOptions) {
    super(`Couldn't check Stripe for Checkouts of request ${id}.`, options);
    this.name = "RequestCheckoutUnknownError";
  }
}

// A request only links to one of its own client's projects.
export class ProjectOfAnotherClientError extends Error {
  constructor(projectRequestId: string, uid: string) {
    super(`Project ${projectRequestId} doesn't belong to client ${uid}.`);
    this.name = "ProjectOfAnotherClientError";
  }
}
