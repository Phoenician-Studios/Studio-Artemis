export class TwilioNotConfiguredError extends Error {
  constructor(variable: string) {
    super(
      `${variable} is not set, so the phone demo is unavailable. Add it to the environment (see .env.example).`,
    );
    this.name = "TwilioNotConfiguredError";
  }
}
