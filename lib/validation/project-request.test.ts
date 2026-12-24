import { describe, expect, it } from "vitest";
import {
  adminProjectInputSchema,
  contactRequestSchema,
  projectRequestSchema,
} from "@/lib/validation/project-request";

const messagesOf = (result: { error?: { issues: { message: string }[] } }) =>
  result.error?.issues.map(({ message }) => message);

describe("contactRequestSchema", () => {
  const contact = {
    name: "Grace Hopper",
    email: "grace@example.com",
    message: "We need a new booking site.",
  };

  it("trims text and leaves a blank phone out", () => {
    expect(
      contactRequestSchema.parse({
        name: "  Grace  ",
        email: " grace@example.com ",
        phone: "  ",
        message: " A booking site. ",
      }),
    ).toEqual({
      name: "Grace",
      email: "grace@example.com",
      phone: undefined,
      message: "A booking site.",
      honeypot: "",
    });
  });

  it("explains each missing or malformed field", () => {
    const result = contactRequestSchema.safeParse({
      name: "",
      email: "not-an-email",
      phone: "call me",
      message: "",
    });

    expect(messagesOf(result)).toEqual([
      "Enter your name.",
      "Enter a valid email address.",
      "Enter a valid phone number.",
      "Tell us how we can help.",
    ]);
  });

  it.each(["2565550100", "(256) 555-0100", "+1 256.555.0100 ext. 12"])(
    "accepts a phone number written as %s",
    (phone) => {
      expect(contactRequestSchema.parse({ ...contact, phone }).phone).toBe(
        phone,
      );
    },
  );

  it("caps the message length", () => {
    expect(
      contactRequestSchema.safeParse({ ...contact, message: "a".repeat(5001) })
        .success,
    ).toBe(false);
  });

  it("keeps a filled honeypot so the service can discard the message", () => {
    expect(
      contactRequestSchema.parse({ ...contact, honeypot: "555-0100" }).honeypot,
    ).toBe("555-0100");
  });
});

describe("where a visitor came from", () => {
  const contact = {
    name: "Ada",
    email: "ada@example.com",
    message: "Hello.",
  };

  it("is optional, and blank counts as skipped", () => {
    const parsed = contactRequestSchema.parse({
      ...contact,
      referralSource: "",
    });

    expect(parsed.referralSource).toBeUndefined();
    expect(parsed.campaign).toBeUndefined();
  });

  it("never loses a message over a broken campaign", () => {
    expect(
      contactRequestSchema.parse({ ...contact, campaign: { source: 5 } }),
    ).toMatchObject({ message: "Hello.", campaign: undefined });
  });
});

describe("projectRequestSchema", () => {
  const stored = {
    name: "Grace Hopper",
    email: "grace@example.com",
    problem: "We need a new booking site.",
    services: [],
    uid: null,
    status: "new",
    createdAt: new Date("2026-10-01T00:00:00.000Z"),
  };

  it("reads a contact form message, which has no budget, timeline or company", () => {
    expect(projectRequestSchema.parse(stored)).toEqual(stored);
  });

  it("still reads requests saved by the old three-step form", () => {
    const older = {
      ...stored,
      services: ["website"],
      budget: "under-5k",
      timeline: "1-3-months",
      company: "Navy",
      website: "https://navy.example.com",
    };

    expect(projectRequestSchema.parse(older)).toEqual(older);
  });

  it("rejects unknown and repeated services", () => {
    for (const services of [["crypto"], ["website", "website"]]) {
      expect(
        projectRequestSchema.safeParse({ ...stored, services }).success,
      ).toBe(false);
    }
  });
});

describe("adminProjectInputSchema", () => {
  const adminInput = {
    services: ["web-app"],
    budget: "5k-10k",
    timeline: "3-6-months",
    company: " Analytical Engines ",
    website: "engines.example.com",
    problem: " A booking portal for the workshop. ",
    status: "won",
    date: "2024-03-05",
  };

  it("accepts a project without the client's name or email", () => {
    expect(adminProjectInputSchema.parse(adminInput)).toEqual({
      services: ["web-app"],
      budget: "5k-10k",
      timeline: "3-6-months",
      company: "Analytical Engines",
      website: "https://engines.example.com",
      problem: "A booking portal for the workshop.",
      status: "won",
      deliveryStatus: "in_progress",
      date: new Date("2024-03-05T00:00:00.000Z"),
    });
  });

  it("keeps a trimmed project name and the picked delivery status", () => {
    const parsed = adminProjectInputSchema.parse({
      ...adminInput,
      title: " Google Analytics Setup ",
      deliveryStatus: "completed",
    });

    expect(parsed.title).toBe("Google Analytics Setup");
    expect(parsed.deliveryStatus).toBe("completed");
  });

  it("leaves the project name out when it's blank", () => {
    expect(
      adminProjectInputSchema.parse({ ...adminInput, title: "  " }).title,
    ).toBeUndefined();
  });

  it("rejects a project name that's too long", () => {
    const result = adminProjectInputSchema.safeParse({
      ...adminInput,
      title: "a".repeat(121),
    });

    expect(messagesOf(result)?.[0]).toBe(
      "Keep the project name to 120 characters.",
    );
  });

  it("rejects a delivery status it doesn't know", () => {
    expect(
      adminProjectInputSchema.safeParse({
        ...adminInput,
        deliveryStatus: "shipped",
      }).success,
    ).toBe(false);
  });

  it("rejects a project date in the future", () => {
    const result = adminProjectInputSchema.safeParse({
      ...adminInput,
      date: "2999-01-01",
    });

    expect(messagesOf(result)?.[0]).toBe("Pick today or an earlier day.");
  });

  it("leaves the website out when it's blank", () => {
    expect(
      adminProjectInputSchema.parse({ ...adminInput, website: " " }).website,
    ).toBeUndefined();
  });

  it("drops a name, email or honeypot sent with it", () => {
    const parsed = adminProjectInputSchema.parse({
      ...adminInput,
      name: "Someone else",
      email: "someone@example.com",
      honeypot: "bot",
    });

    expect(parsed).not.toHaveProperty("name");
    expect(parsed).not.toHaveProperty("email");
    expect(parsed).not.toHaveProperty("honeypot");
  });

  it("asks for each required answer in words an admin reads", () => {
    const result = adminProjectInputSchema.safeParse({
      services: [],
      company: "",
      website: "",
      problem: "",
      date: "",
    });

    expect(result.error?.issues.map(({ message }) => message)).toEqual([
      "Pick at least one service.",
      "Pick a budget range.",
      "Pick a launch window.",
      "Enter the client's company name.",
      "Describe what the project covers.",
      "Pick a status.",
      "Enter a date, like 2026-03-14.",
    ]);
  });

  it("rejects a status outside the pipeline", () => {
    expect(
      adminProjectInputSchema.safeParse({ ...adminInput, status: "paid" })
        .success,
    ).toBe(false);
  });
});
