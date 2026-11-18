import { describe, expect, it } from "vitest";
import {
  demoAccessRequestInputSchema,
  demoAccessRequestSubmissionSchema,
  demoGrantOptionsSchema,
  demoGrantSchema,
  demoTokenSchema,
  requestFullDemoInputSchema,
} from "@/lib/validation/demo-access";

const validInput = {
  name: "Grace Hopper",
  email: "Grace@Example.com",
  channels: ["chat"],
};

describe("demoAccessRequestInputSchema", () => {
  it("accepts a request and lowercases the email so it matches an account", () => {
    expect(demoAccessRequestInputSchema.parse(validInput)).toEqual({
      name: "Grace Hopper",
      email: "grace@example.com",
      channels: ["chat"],
    });
  });

  it("drops blank optional fields", () => {
    expect(
      demoAccessRequestInputSchema.parse({
        ...validInput,
        company: "  ",
        note: "",
      }),
    ).toEqual({
      name: "Grace Hopper",
      email: "grace@example.com",
      channels: ["chat"],
    });
  });

  it.each([
    [{ ...validInput, name: " " }, "Enter your name."],
    [{ ...validInput, email: "grace" }, "Enter a valid email address."],
    [{ ...validInput, channels: [] }, "Pick at least one demo."],
    [{ ...validInput, channels: ["chat", "chat"] }, "Pick each demo once."],
  ])("rejects %j with a message", (input, message) => {
    const result = demoAccessRequestInputSchema.safeParse(input);

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe(message);
  });

  it("rejects channels other than phone and chat", () => {
    expect(
      demoAccessRequestInputSchema.safeParse({
        ...validInput,
        channels: ["browser"],
      }).success,
    ).toBe(false);
  });
});

describe("demoAccessRequestSubmissionSchema", () => {
  it("defaults the honeypot to empty", () => {
    expect(demoAccessRequestSubmissionSchema.parse(validInput).honeypot).toBe(
      "",
    );
  });
});

describe("requestFullDemoInputSchema", () => {
  it("validates what the receptionist collected", () => {
    expect(
      requestFullDemoInputSchema.parse({
        name: "Grace",
        email: "grace@example.com",
        channels: ["phone", "chat"],
        company: "Hopper Logistics",
      }),
    ).toEqual({
      name: "Grace",
      email: "grace@example.com",
      channels: ["phone", "chat"],
      company: "Hopper Logistics",
    });
  });

  it("rejects unknown fields", () => {
    expect(
      requestFullDemoInputSchema.safeParse({ ...validInput, admin: true })
        .success,
    ).toBe(false);
  });
});

describe("demoGrantOptionsSchema", () => {
  it("reads the numbers an admin typed", () => {
    expect(
      demoGrantOptionsSchema.parse({
        expiresInDays: "14",
        minutesBudget: "45",
      }),
    ).toEqual({ expiresInDays: 14, minutesBudget: 45 });
  });

  it.each([
    { expiresInDays: "0", minutesBudget: "30" },
    { expiresInDays: "91", minutesBudget: "30" },
    { expiresInDays: "7", minutesBudget: "0" },
    { expiresInDays: "7", minutesBudget: "1.5" },
    { expiresInDays: "", minutesBudget: "30" },
  ])("rejects %j", (input) => {
    expect(demoGrantOptionsSchema.safeParse(input).success).toBe(false);
  });
});

describe("demoGrantSchema", () => {
  const base = {
    requestId: "request-1",
    channels: ["chat"],
    expiresAt: new Date("2026-11-25T00:00:00.000Z"),
    minutesBudget: 30,
    minutesUsed: 0,
    createdAt: new Date("2026-11-18T00:00:00.000Z"),
  };

  it("accepts an account grant with a uid", () => {
    expect(
      demoGrantSchema.safeParse({ ...base, mode: "account", uid: "user-1" })
        .success,
    ).toBe(true);
  });

  it("accepts a link grant with a token hash", () => {
    expect(
      demoGrantSchema.safeParse({
        ...base,
        mode: "link",
        tokenHash: "a".repeat(64),
      }).success,
    ).toBe(true);
  });

  it.each([
    { mode: "account" },
    { mode: "account", uid: "user-1", tokenHash: "a".repeat(64) },
    { mode: "link" },
    { mode: "link", tokenHash: "a".repeat(64), uid: "user-1" },
  ])("rejects a grant whose fields don't match its mode: %j", (fields) => {
    expect(demoGrantSchema.safeParse({ ...base, ...fields }).success).toBe(
      false,
    );
  });

  it("accepts only a six-digit phone code", () => {
    const grant = { ...base, mode: "account", uid: "user-1" };

    expect(
      demoGrantSchema.safeParse({ ...grant, phoneCode: "012345" }).success,
    ).toBe(true);
    expect(
      demoGrantSchema.safeParse({ ...grant, phoneCode: "12345" }).success,
    ).toBe(false);
  });
});

describe("demoTokenSchema", () => {
  it("accepts 32 random bytes in base64url", () => {
    expect(demoTokenSchema.safeParse("A".repeat(43)).success).toBe(true);
  });

  it.each(["short", "A".repeat(44), `${"A".repeat(42)}/`])(
    "rejects %j",
    (token) => {
      expect(demoTokenSchema.safeParse(token).success).toBe(false);
    },
  );
});
