import { describe, expect, it } from "vitest";
import {
  bookDiscoveryCallInputSchema,
  callIdSchema,
  callTurnInputSchema,
  captureLeadInputSchema,
  maxUtteranceLength,
  receptionistCallSchema,
  turnEventSchema,
} from "@/lib/validation/receptionist";

describe("captureLeadInputSchema", () => {
  it("accepts a name and a need, trimming text", () => {
    expect(
      captureLeadInputSchema.parse({ name: " Grace ", need: "A booking site" }),
    ).toEqual({ name: "Grace", need: "A booking site" });
  });

  it("treats blank optional fields as not given", () => {
    expect(
      captureLeadInputSchema.parse({
        name: "Grace",
        need: "A site",
        email: " ",
        phone: "",
      }),
    ).toEqual({ name: "Grace", need: "A site" });
  });

  it("rejects an invalid email, a missing need and unknown fields", () => {
    expect(
      captureLeadInputSchema.safeParse({
        name: "Grace",
        need: "A site",
        email: "not an email",
      }).success,
    ).toBe(false);
    expect(captureLeadInputSchema.safeParse({ name: "Grace" }).success).toBe(
      false,
    );
    expect(
      captureLeadInputSchema.safeParse({
        name: "Grace",
        need: "A site",
        kind: "booking",
      }).success,
    ).toBe(false);
  });
});

describe("bookDiscoveryCallInputSchema", () => {
  it("requires a preferred time", () => {
    const lead = { name: "Grace", need: "A site" };

    expect(bookDiscoveryCallInputSchema.safeParse(lead).success).toBe(false);
    expect(
      bookDiscoveryCallInputSchema.parse({ ...lead, preferredTime: "Tue" }),
    ).toEqual({ ...lead, preferredTime: "Tue" });
  });
});

describe("callIdSchema", () => {
  it("accepts a 32-byte base64url id", () => {
    expect(callIdSchema.safeParse("a".repeat(43)).success).toBe(true);
  });

  it("rejects short, long and path-like ids", () => {
    for (const id of ["abc", "a".repeat(44), `${"a".repeat(41)}/b`]) {
      expect(callIdSchema.safeParse(id).success).toBe(false);
    }
  });
});

describe("callTurnInputSchema", () => {
  it("accepts only the utterance, trimmed", () => {
    expect(
      callTurnInputSchema.parse({ utterance: " Hi ", role: "receptionist" }),
    ).toEqual({ utterance: "Hi" });
  });

  it("rejects blank and overlong utterances", () => {
    expect(callTurnInputSchema.safeParse({ utterance: " " }).success).toBe(
      false,
    );
    expect(
      callTurnInputSchema.safeParse({
        utterance: "a".repeat(maxUtteranceLength + 1),
      }).success,
    ).toBe(false);
  });
});

describe("receptionistCallSchema", () => {
  it("accepts a new browser call", () => {
    const call = {
      channel: "browser",
      transcript: [
        { role: "receptionist", text: "Hi!", at: new Date("2026-11-18") },
      ],
      turnCount: 0,
      status: "active",
      startedAt: new Date("2026-11-18"),
    };

    expect(receptionistCallSchema.parse(call)).toEqual(call);
  });
});

describe("turnEventSchema", () => {
  it("parses each event type and rejects unknown ones", () => {
    expect(turnEventSchema.parse({ type: "text", text: "Hi" })).toEqual({
      type: "text",
      text: "Hi",
    });
    expect(turnEventSchema.parse({ type: "done", callEnded: true })).toEqual({
      type: "done",
      callEnded: true,
    });
    expect(turnEventSchema.safeParse({ type: "tool" }).success).toBe(false);
  });
});
