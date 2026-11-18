import "server-only";
import { getServerEnv } from "@/lib/env";
import { TwilioNotConfiguredError } from "@/lib/twilio/errors";

// The demo never calls Twilio's API: Twilio calls the webhooks, and the auth
// token only verifies that it did.
export const getTwilioAuthToken = (): string => {
  const { TWILIO_AUTH_TOKEN } = getServerEnv();
  if (!TWILIO_AUTH_TOKEN) {
    throw new TwilioNotConfiguredError("TWILIO_AUTH_TOKEN");
  }
  return TWILIO_AUTH_TOKEN;
};

// The number callers dial, in E.164 form, once both Twilio values are set.
export const getDemoPhoneNumber = (): string | undefined => {
  const { TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER } = getServerEnv();
  return TWILIO_AUTH_TOKEN ? TWILIO_PHONE_NUMBER : undefined;
};
