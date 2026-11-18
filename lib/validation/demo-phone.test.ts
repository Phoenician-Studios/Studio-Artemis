import { describe, expect, it } from "vitest";
import {
  phoneVoiceStepSchema,
  twilioStatusParamsSchema,
  twilioVoiceParamsSchema,
} from "@/lib/validation/demo-phone";

const callSid = `CA${"a1".repeat(16)}`;

describe("twilioVoiceParamsSchema", () => {
  it("reads the call, the keyed digits and what the caller said", () => {
    expect(
      twilioVoiceParamsSchema.parse({
        CallSid: callSid,
        From: "+15550102030",
        Digits: "123456",
        SpeechResult: "  Hello there. ",
        AccountSid: "AC123",
      }),
    ).toEqual({
      CallSid: callSid,
      From: "+15550102030",
      Digits: "123456",
      SpeechResult: "Hello there.",
    });
  });

  it("treats blank digits and speech as nothing heard", () => {
    expect(
      twilioVoiceParamsSchema.parse({
        CallSid: callSid,
        Digits: "",
        SpeechResult: " ",
      }),
    ).toEqual({ CallSid: callSid });
  });

  it("keeps the start of a very long utterance", () => {
    const parsed = twilioVoiceParamsSchema.parse({
      CallSid: callSid,
      SpeechResult: "a".repeat(5000),
    });
    expect(parsed.SpeechResult).toHaveLength(1000);
  });

  it("rejects a malformed call SID", () => {
    expect(
      twilioVoiceParamsSchema.safeParse({ CallSid: "CA123" }).success,
    ).toBe(false);
  });
});

describe("twilioStatusParamsSchema", () => {
  it("reads the call and its status", () => {
    expect(
      twilioStatusParamsSchema.parse({
        CallSid: callSid,
        CallStatus: "completed",
      }),
    ).toEqual({ CallSid: callSid, CallStatus: "completed" });
  });
});

describe("phoneVoiceStepSchema", () => {
  it("defaults a missing or unknown step to answering the call", () => {
    expect(phoneVoiceStepSchema.parse(null)).toBe("answer");
    expect(phoneVoiceStepSchema.parse("other")).toBe("answer");
    expect(phoneVoiceStepSchema.parse("speech")).toBe("speech");
  });
});
