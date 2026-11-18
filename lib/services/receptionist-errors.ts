export class CallNotFoundError extends Error {
  constructor() {
    super("This call does not exist.");
    this.name = "CallNotFoundError";
  }
}

export class CallNotActiveError extends Error {
  constructor() {
    super("This call has already ended.");
    this.name = "CallNotActiveError";
  }
}

export class CallLimitReachedError extends Error {
  constructor() {
    super("This demo call has reached its time or turn limit.");
    this.name = "CallLimitReachedError";
  }
}

// Two turns raced on one call; the caller should wait for the reply.
export class CallBusyError extends Error {
  constructor() {
    super("The receptionist is still answering the last message.");
    this.name = "CallBusyError";
  }
}

export class CallRateLimitError extends Error {
  constructor() {
    super("Too many demo calls from this client. Try again in a few minutes.");
    this.name = "CallRateLimitError";
  }
}
