export class DemoRequestNotFoundError extends Error {
  constructor(requestId: string) {
    super(`No demo access request ${requestId}.`);
    this.name = "DemoRequestNotFoundError";
  }
}

export class DemoGrantNotFoundError extends Error {
  constructor(grantId: string) {
    super(`No demo grant ${grantId}.`);
    this.name = "DemoGrantNotFoundError";
  }
}

export class DemoAccountNotFoundError extends Error {
  constructor(readonly email: string) {
    super(`No account uses ${email}.`);
    this.name = "DemoAccountNotFoundError";
  }
}

export class DemoRequestNotPendingError extends Error {
  constructor(requestId: string) {
    super(`Demo access request ${requestId} was already answered.`);
    this.name = "DemoRequestNotPendingError";
  }
}

export class DemoRequestRateLimitError extends Error {
  constructor() {
    super("Too many demo access requests from this client.");
    this.name = "DemoRequestRateLimitError";
  }
}

// Missing, expired or revoked access, or access without the chat demo.
export class DemoChatAccessError extends Error {
  constructor() {
    super(
      "This chat demo isn't available. It may have expired or been switched off.",
    );
    this.name = "DemoChatAccessError";
  }
}

export class DemoMinutesSpentError extends Error {
  constructor() {
    super("This demo has used all its minutes. Ask us for more time.");
    this.name = "DemoMinutesSpentError";
  }
}
