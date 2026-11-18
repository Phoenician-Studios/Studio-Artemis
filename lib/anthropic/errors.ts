export class AnthropicNotConfiguredError extends Error {
  constructor(variable: string) {
    super(
      `${variable} is not set, so the AI receptionist is unavailable. Add it to the environment (see .env.example).`,
    );
    this.name = "AnthropicNotConfiguredError";
  }
}
