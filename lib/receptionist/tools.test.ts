import { describe, expect, it } from "vitest";
import {
  InvalidToolCallError,
  parseToolCall,
  receptionistTools,
} from "@/lib/receptionist/tools";

describe("receptionistTools", () => {
  it("offers lead capture, booking, demo requests and hanging up", () => {
    expect(receptionistTools.map(({ name }) => name)).toEqual([
      "capture_lead",
      "book_discovery_call",
      "request_full_demo",
      "end_call",
    ]);
  });

  it("describes each input as a closed JSON Schema object", () => {
    for (const tool of receptionistTools) {
      expect(tool.description).toEqual(expect.any(String));
      expect(tool.input_schema).toMatchObject({
        type: "object",
        additionalProperties: false,
      });
    }
  });

  it("requires a preferred time only for bookings", () => {
    const [captureLead, bookCall] = receptionistTools;

    expect(captureLead?.input_schema.required).toEqual(["name", "need"]);
    expect(bookCall?.input_schema.required).toEqual([
      "name",
      "need",
      "preferredTime",
    ]);
  });
});

describe("parseToolCall", () => {
  it("validates a lead", () => {
    expect(
      parseToolCall("capture_lead", { name: "Grace", need: "An app" }),
    ).toEqual({
      name: "capture_lead",
      input: { name: "Grace", need: "An app" },
    });
  });

  it("validates a booking", () => {
    expect(
      parseToolCall("book_discovery_call", {
        name: "Grace",
        need: "An app",
        preferredTime: "Friday morning",
      }),
    ).toEqual({
      name: "book_discovery_call",
      input: { name: "Grace", need: "An app", preferredTime: "Friday morning" },
    });
  });

  it("requires a name, email and the demos for a demo request", () => {
    const requestFullDemo = receptionistTools.find(
      ({ name }) => name === "request_full_demo",
    );

    expect(requestFullDemo?.input_schema.required).toEqual([
      "name",
      "email",
      "channels",
    ]);
  });

  it("validates a demo request", () => {
    expect(
      parseToolCall("request_full_demo", {
        name: "Grace",
        email: "Grace@Example.com",
        channels: ["phone"],
      }),
    ).toEqual({
      name: "request_full_demo",
      input: { name: "Grace", email: "grace@example.com", channels: ["phone"] },
    });
  });

  it("accepts end_call with no input", () => {
    expect(parseToolCall("end_call", {})).toEqual({
      name: "end_call",
      input: {},
    });
  });

  it("rejects input that doesn't match the schema", () => {
    expect(() => parseToolCall("capture_lead", { name: "Grace" })).toThrow(
      InvalidToolCallError,
    );
  });

  it("rejects a tool it doesn't offer", () => {
    expect(() => parseToolCall("delete_everything", {})).toThrow(
      InvalidToolCallError,
    );
  });
});
