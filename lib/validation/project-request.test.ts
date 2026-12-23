import { describe, expect, it } from "vitest";
import {
  adminProjectInputSchema,
  budgetTimelineStepSchema,
  contactStepSchema,
  intakeDraftSchema,
  parseRequestedServices,
  projectRequestInputSchema,
  projectRequestSchema,
  projectRequestSubmissionSchema,
  servicesStepSchema,
} from "@/lib/validation/project-request";

const validInput = {
  services: ["website", "ai-assistant"],
  budget: "10k-25k",
  timeline: "1-3-months",
  name: "Grace Hopper",
  email: "grace@example.com",
  company: "Navy",
  website: "https://navy.example.com",
  problem: "We need a new booking site.",
};

const firstError = (result: { error?: { issues: { message: string }[] } }) =>
  result.error?.issues[0]?.message;

describe("servicesStepSchema", () => {
  it("requires at least one service", () => {
    const result = servicesStepSchema.safeParse({ services: [] });

    expect(firstError(result)).toBe("Pick at least one service.");
  });

  it("rejects unknown and repeated services", () => {
    expect(servicesStepSchema.safeParse({ services: ["crypto"] }).success).toBe(
      false,
    );
    expect(
      servicesStepSchema.safeParse({ services: ["website", "website"] })
        .success,
    ).toBe(false);
  });
});

describe("budgetTimelineStepSchema", () => {
  it("asks for a budget and a timeline", () => {
    const result = budgetTimelineStepSchema.safeParse({});

    expect(result.error?.issues.map(({ message }) => message)).toEqual([
      "Pick a budget range.",
      "Pick a launch window.",
    ]);
  });

  it("accepts the small-project ranges", () => {
    expect(
      budgetTimelineStepSchema.safeParse({
        budget: "under-1k",
        timeline: "asap",
      }).success,
    ).toBe(true);
  });

  it("no longer offers the retired Under $5k range", () => {
    expect(
      budgetTimelineStepSchema.safeParse({
        budget: "under-5k",
        timeline: "asap",
      }).success,
    ).toBe(false);
  });
});

describe("projectRequestSchema", () => {
  it("still reads requests saved with a retired budget range", () => {
    const stored = {
      ...validInput,
      budget: "under-5k",
      uid: null,
      status: "new",
      createdAt: new Date("2026-10-01T00:00:00.000Z"),
    };

    expect(projectRequestSchema.parse(stored).budget).toBe("under-5k");
  });

  it("reads requests saved before projects had a name or delivery status", () => {
    const parsed = projectRequestSchema.parse({
      ...validInput,
      uid: "ada",
      status: "won",
      createdAt: new Date("2026-10-01T00:00:00.000Z"),
    });

    expect(parsed.title).toBeUndefined();
    expect(parsed.deliveryStatus).toBeUndefined();
  });
});

describe("contactStepSchema", () => {
  it("trims text and leaves an empty website out", () => {
    const result = contactStepSchema.parse({
      name: "  Grace  ",
      email: " grace@example.com ",
      company: " Navy ",
      website: "  ",
      problem: " A booking site. ",
    });

    expect(result).toEqual({
      name: "Grace",
      email: "grace@example.com",
      company: "Navy",
      website: undefined,
      problem: "A booking site.",
    });
  });

  it("adds https:// to a bare domain", () => {
    const result = contactStepSchema.parse({
      ...validInput,
      website: "navy.example.com",
    });

    expect(result.website).toBe("https://navy.example.com");
  });

  it("explains each missing or malformed field", () => {
    const result = contactStepSchema.safeParse({
      name: "",
      email: "not-an-email",
      company: "",
      website: "javascript:alert(1)",
      problem: "",
    });

    expect(result.error?.issues.map(({ message }) => message)).toEqual([
      "Enter your name.",
      "Enter a valid email address.",
      "Enter your company name.",
      "Enter a valid website address, like acme.com.",
      "Tell us what this should solve.",
    ]);
  });

  it("caps the problem description length", () => {
    const result = contactStepSchema.safeParse({
      ...validInput,
      problem: "a".repeat(5001),
    });

    expect(result.success).toBe(false);
  });
});

describe("projectRequestInputSchema", () => {
  it("accepts a complete request", () => {
    expect(projectRequestInputSchema.parse(validInput)).toEqual(validInput);
  });
});

describe("projectRequestSubmissionSchema", () => {
  it("defaults the honeypot to empty", () => {
    expect(projectRequestSubmissionSchema.parse(validInput).honeypot).toBe("");
  });

  it("keeps a filled honeypot so the service can discard the request", () => {
    const result = projectRequestSubmissionSchema.parse({
      ...validInput,
      honeypot: "555-0100",
    });

    expect(result.honeypot).toBe("555-0100");
  });
});

describe("intakeDraftSchema", () => {
  const draft = {
    stepIndex: 1,
    values: {
      services: ["website"],
      budget: "5k-10k",
      name: "Grace",
      email: "not an email yet",
      company: "",
      website: "",
      problem: "",
    },
  };

  it("keeps half-finished answers as typed", () => {
    expect(intakeDraftSchema.parse(draft)).toEqual(draft);
  });

  it("drops a honeypot value so a restored draft never carries one", () => {
    const parsed = intakeDraftSchema.parse({
      ...draft,
      values: { ...draft.values, honeypot: "555-0100" },
    });

    expect(parsed.values).not.toHaveProperty("honeypot");
  });

  it("rejects unknown option ids and negative steps", () => {
    expect(
      intakeDraftSchema.safeParse({
        ...draft,
        values: { ...draft.values, services: ["rocket"] },
      }).success,
    ).toBe(false);
    expect(
      intakeDraftSchema.safeParse({ ...draft, stepIndex: -1 }).success,
    ).toBe(false);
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

    expect(firstError(result)).toBe("Keep the project name to 120 characters.");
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

    expect(firstError(result)).toBe("Pick today or an earlier day.");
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

describe("parseRequestedServices", () => {
  it("keeps known services once each, in the form's order", () => {
    expect(
      parseRequestedServices("logo,google-ads,nonsense,google-ads"),
    ).toEqual(["google-ads", "logo"]);
  });

  it.each([null, "", ","])("finds nothing in %j", (value) => {
    expect(parseRequestedServices(value)).toEqual([]);
  });
});
