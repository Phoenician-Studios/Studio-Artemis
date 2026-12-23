// The project has no agreement, or the agreement belongs to someone else.
// One error for both, so ids reveal nothing.
export class AgreementNotFoundError extends Error {
  constructor(projectRequestId: string) {
    super(`Project request ${projectRequestId} has no agreement to use.`);
    this.name = "AgreementNotFoundError";
  }
}

export class AgreementAlreadySignedError extends Error {
  constructor(projectRequestId: string) {
    super(`The agreement for ${projectRequestId} is already signed.`);
    this.name = "AgreementAlreadySignedError";
  }
}

// An admin still has to confirm the final price.
export class AgreementNotReadyError extends Error {
  constructor(projectRequestId: string) {
    super(`The agreement for ${projectRequestId} has no final price yet.`);
    this.name = "AgreementNotReadyError";
  }
}

// The price or wording changed after the client opened the page.
export class AgreementChangedError extends Error {
  constructor(projectRequestId: string) {
    super(`The agreement for ${projectRequestId} changed since it was read.`);
    this.name = "AgreementChangedError";
  }
}

// The client has to sign before they can pay for the project.
export class AgreementUnsignedError extends Error {
  constructor(projectRequestId: string) {
    super(`The agreement for ${projectRequestId} is not signed yet.`);
    this.name = "AgreementUnsignedError";
  }
}
