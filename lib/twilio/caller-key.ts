import "server-only";
import { createHmac } from "node:crypto";
import { getTwilioAuthToken } from "@/lib/twilio/config";

// Rate limits are stored, and callers' numbers must not be. There are few
// enough phone numbers to reverse a plain hash, so this one is keyed.
export const callerKeyFor = (phoneNumber: string): string =>
  createHmac("sha256", getTwilioAuthToken())
    .update(`caller:${phoneNumber}`)
    .digest("hex");
