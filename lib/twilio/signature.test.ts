// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  computeTwilioSignature,
  isValidTwilioSignature,
} from "@/lib/twilio/signature";

// Expected signatures come from the official `twilio` package
// (getExpectedTwilioSignature); the first is the example in Twilio's docs.
const docsExample = {
  authToken: "12345",
  url: "https://mycompany.com/myapp.php?foo=1&bar=2",
  params: new URLSearchParams({
    CallSid: "CA1234567890ABCDE",
    Caller: "+12349013030",
    Digits: "1234",
    From: "+12349013030",
    To: "+18005551212",
  }),
  signature: "0/KCTR6DLpKmkAf8muzZqo1nDgQ=",
};

const voiceExample = {
  authToken: "test-auth-token",
  url: "https://studio.example/api/receptionist/twilio/voice?step=code",
  // Out of order on purpose: the signature sorts the parameters.
  params: new URLSearchParams({
    SpeechResult: "Hi & <there>",
    From: "+15551234567",
    Digits: "123456",
    CallSid: `CA${"0".repeat(32)}`,
  }),
  signature: "Udr4TIRiK+JZWcv18VJOMKPqoZo=",
};

describe("computeTwilioSignature", () => {
  it("matches Twilio's documented example", () => {
    const { authToken, url, params, signature } = docsExample;
    expect(computeTwilioSignature({ authToken, url, params })).toBe(signature);
  });

  it("sorts parameters and keeps special characters as sent", () => {
    const { authToken, url, params, signature } = voiceExample;
    expect(computeTwilioSignature({ authToken, url, params })).toBe(signature);
  });

  it("signs the URL alone when there are no parameters", () => {
    expect(
      computeTwilioSignature({
        authToken: "test-auth-token",
        url: "https://studio.example/api/receptionist/twilio/status",
        params: new URLSearchParams(),
      }),
    ).toBe("hFYAhAdXFfengjMI99lUBxgcy9k=");
  });
});

describe("isValidTwilioSignature", () => {
  it("accepts a good signature", () => {
    expect(isValidTwilioSignature(voiceExample)).toBe(true);
  });

  it("rejects a bad or missing signature", () => {
    expect(isValidTwilioSignature({ ...voiceExample, signature: "bad" })).toBe(
      false,
    );
    expect(
      isValidTwilioSignature({
        ...voiceExample,
        signature: docsExample.signature,
      }),
    ).toBe(false);
    expect(isValidTwilioSignature({ ...voiceExample, signature: null })).toBe(
      false,
    );
  });

  it("rejects a signature made for another URL", () => {
    expect(
      isValidTwilioSignature({
        ...voiceExample,
        url: "https://attacker.example/api/receptionist/twilio/voice?step=code",
      }),
    ).toBe(false);
    expect(
      isValidTwilioSignature({
        ...voiceExample,
        url: "https://studio.example/api/receptionist/twilio/voice?step=speech",
      }),
    ).toBe(false);
  });

  it("rejects tampered, added or removed parameters", () => {
    const tampered = new URLSearchParams(voiceExample.params);
    tampered.set("Digits", "654321");
    const added = new URLSearchParams(voiceExample.params);
    added.append("CallStatus", "completed");
    const removed = new URLSearchParams(voiceExample.params);
    removed.delete("From");

    for (const params of [tampered, added, removed]) {
      expect(isValidTwilioSignature({ ...voiceExample, params })).toBe(false);
    }
  });

  it("rejects a signature made with another auth token", () => {
    expect(
      isValidTwilioSignature({ ...voiceExample, authToken: "other-token" }),
    ).toBe(false);
  });
});
