import { describe, expect, it, vi } from "vitest";
import {
  createProjectRequestService,
  RateLimitExceededError,
} from "@/lib/services/project-request-service";
import type { RateLimiter } from "@/lib/services/rate-limiter";
import type { ProjectRequestSubmission } from "@/lib/types/models";

const submittedAt = new Date("2026-11-01T12:00:00.000Z");

const submission: ProjectRequestSubmission = {
  services: ["web-app"],
  budget: "25k-plus",
  timeline: "flexible",
  name: "Grace Hopper",
  email: "grace@example.com",
  company: "Navy",
  website: undefined,
  problem: "We need a client portal.",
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

    await service.submit({ submission, uid: null, clientKey: "1.2.3.4" });

    expect(projectRequests.create).toHaveBeenCalledWith({
      services: ["web-app"],
      budget: "25k-plus",
      timeline: "flexible",
      name: "Grace Hopper",
      email: "grace@example.com",
      company: "Navy",
      website: undefined,
      problem: "We need a client portal.",
      uid: null,
      status: "new",
      createdAt: submittedAt,
    });
  });

  it("keeps the calculator's price as text", async () => {
    const { projectRequests, service } = setup();

    await service.submit({
      submission: {
        ...submission,
        priceSelection: { start: "website", pages: 3, addOns: [] },
      },
      uid: null,
      clientKey: "a",
    });

    const [stored] = projectRequests.create.mock.lastCall ?? [];
    expect(stored).toMatchObject({
      estimate:
        "Marketing website: $599\nWebsite hosting: $9/mo\nTotal: $599 one time, plus $9 a month for hosting",
    });
    expect(stored).not.toHaveProperty("priceSelection");
  });

  it("attaches the uid of a signed-in client", async () => {
    const { projectRequests, service } = setup();

    await service.submit({ submission, uid: "client-uid", clientKey: "a" });

    expect(projectRequests.create).toHaveBeenCalledWith(
      expect.objectContaining({ uid: "client-uid" }),
    );
  });

  it("silently drops a request whose honeypot was filled", async () => {
    const { projectRequests, service } = setup();

    await service.submit({
      submission: { ...submission, honeypot: "555-0100" },
      uid: null,
      clientKey: "a",
    });

    expect(projectRequests.create).not.toHaveBeenCalled();
  });

  it("rate limits by client key before storing anything", async () => {
    const rateLimiter = { tryConsume: vi.fn(denyAll.tryConsume) };
    const { projectRequests, service } = setup(rateLimiter);

    await expect(
      service.submit({ submission, uid: null, clientKey: "1.2.3.4" }),
    ).rejects.toBeInstanceOf(RateLimitExceededError);

    expect(rateLimiter.tryConsume).toHaveBeenCalledWith("1.2.3.4");
    expect(projectRequests.create).not.toHaveBeenCalled();
  });

  it("rejects data the stored schema would not accept", async () => {
    const { service } = setup();

    await expect(
      service.submit({
        submission: { ...submission, services: [] },
        uid: null,
        clientKey: "a",
      }),
    ).rejects.toThrow();
  });
});
