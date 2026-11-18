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
