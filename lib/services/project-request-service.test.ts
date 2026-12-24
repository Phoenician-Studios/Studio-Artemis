import { describe, expect, it, vi } from "vitest";
import {
  createProjectRequestService,
  RateLimitExceededError,
} from "@/lib/services/project-request-service";
import type { RateLimiter } from "@/lib/services/rate-limiter";
import type { ContactRequest } from "@/lib/types/models";

const submittedAt = new Date("2026-11-01T12:00:00.000Z");

const contact: ContactRequest = {
  name: "Grace Hopper",
  email: "grace@example.com",
  phone: "256-555-0100",
  message: "We need a client portal.",
  honeypot: "",
};

const allowAll: RateLimiter = { tryConsume: async () => true };
const denyAll: RateLimiter = { tryConsume: async () => false };

const setup = (rateLimiter: RateLimiter = allowAll) => {
  const projectRequests = { create: vi.fn().mockResolvedValue(undefined) };
  const service = createProjectRequestService({
    projectRequests,
    rateLimiter,
    now: () => submittedAt,
  });
  return { projectRequests, service };
};

describe("project request service", () => {
  it("stores a new guest request without the honeypot", async () => {
    const { projectRequests, service } = setup();

    await service.submit({ contact, uid: null, clientKey: "1.2.3.4" });

    expect(projectRequests.create).toHaveBeenCalledWith({
      services: [],
      name: "Grace Hopper",
      email: "grace@example.com",
      phone: "256-555-0100",
      problem: "We need a client portal.",
      uid: null,
      status: "new",
      createdAt: submittedAt,
    });
  });

  it("keeps the calculator's price as text, with the services in it", async () => {
    const { projectRequests, service } = setup();

    await service.submit({
      contact: {
        ...contact,
        priceSelection: { start: "website", pages: 3, addOns: [] },
      },
      uid: null,
      clientKey: "a",
    });

    const [stored] = projectRequests.create.mock.lastCall ?? [];
    expect(stored).toMatchObject({
      services: ["website"],
      estimate:
        "Marketing website: $799\nWebsite hosting: $9/mo\nTotal: $799 one time, plus $9 a month for hosting",
    });
    expect(stored).not.toHaveProperty("priceSelection");
    expect(stored.agreement).toMatchObject({
      oneTimeLines: [{ name: "Marketing website", amount: 79_900 }],
      monthlyLines: [{ name: "Website hosting", amount: 900 }],
      needsFinalPrice: false,
      pricedAt: submittedAt,
    });
  });

  it("keeps where the visitor came from", async () => {
    const { projectRequests, service } = setup();
    const lead = {
      referralSource: "outreach",
      campaign: { source: "visit", medium: "in-person" },
    } as const;

    await service.submit({
      contact: { ...contact, ...lead },
      uid: null,
      clientKey: "a",
    });

    expect(projectRequests.create).toHaveBeenCalledWith(
      expect.objectContaining(lead),
    );
  });

  it("attaches the uid of a signed-in client", async () => {
    const { projectRequests, service } = setup();

    await service.submit({ contact, uid: "client-uid", clientKey: "a" });

    expect(projectRequests.create).toHaveBeenCalledWith(
      expect.objectContaining({ uid: "client-uid" }),
    );
  });

  it("silently drops a request whose honeypot was filled", async () => {
    const { projectRequests, service } = setup();

    await service.submit({
      contact: { ...contact, honeypot: "555-0100" },
      uid: null,
      clientKey: "a",
    });

    expect(projectRequests.create).not.toHaveBeenCalled();
  });

  it("rate limits by client key before storing anything", async () => {
    const rateLimiter = { tryConsume: vi.fn(denyAll.tryConsume) };
    const { projectRequests, service } = setup(rateLimiter);

    await expect(
      service.submit({ contact, uid: null, clientKey: "1.2.3.4" }),
    ).rejects.toBeInstanceOf(RateLimitExceededError);

    expect(rateLimiter.tryConsume).toHaveBeenCalledWith("1.2.3.4");
    expect(projectRequests.create).not.toHaveBeenCalled();
  });

  it("rejects data the stored schema would not accept", async () => {
    const { service } = setup();

    await expect(
      service.submit({
        contact: { ...contact, name: "" },
        uid: null,
        clientKey: "a",
      }),
    ).rejects.toThrow();
  });
});
