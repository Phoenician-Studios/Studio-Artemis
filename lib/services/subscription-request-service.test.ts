// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { BillingProfileNotFoundError } from "@/lib/services/billing-service";
import { ProjectRequestWithoutAccountError } from "@/lib/services/payment-request-errors";
import { ProjectRequestNotFoundError } from "@/lib/services/project-request-errors";
import {
  SubscriptionRequestClosedError,
  SubscriptionRequestNotFoundError,
} from "@/lib/services/subscription-request-errors";
import { createSubscriptionRequestService } from "@/lib/services/subscription-request-service";
import type {
  ProjectRequest,
  SubscriptionRequest,
  SubscriptionRequestData,
  User,
} from "@/lib/types/models";
import { buildProjectRequest } from "@/tests/support/billing-fixtures";
import { aSubscriptionRequest } from "@/tests/support/portal-fixtures";

const now = new Date("2026-11-01T12:00:00.000Z");

const client: User = {
  id: "ada",
  email: "ada@example.com",
  displayName: "Ada Lovelace",
  role: "client",
  stripeCustomerId: null,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
};

const plan = { planName: "Website care", monthlyAmount: 4900 };

const setup = ({
  users = [client],
  projectRequests = [] as ProjectRequest[],
  subscriptionRequests = [] as SubscriptionRequest[],
} = {}) => {
  const store = new Map(
    subscriptionRequests.map((request) => [request.id, request]),
  );
  const deps = {
    subscriptionRequests: {
      create: vi.fn(async (data: SubscriptionRequestData) => {
        const created = { ...data, id: "sr_new" };
        store.set(created.id, created);
        return created;
      }),
      update: vi.fn(
        async (
          id: string,
          change: (
            stored: SubscriptionRequest,
          ) => SubscriptionRequest | undefined,
        ) => {
          const stored = store.get(id);
          const changed = stored && change(stored);
          if (changed) store.set(id, changed);
          return changed;
        },
      ),
    },
    users: {
      findById: vi.fn(async (uid: string) =>
        users.find(({ id }) => id === uid),
      ),
    },
    projectRequests: {
      findById: vi.fn(async (id: string) =>
        projectRequests.find((request) => request.id === id),
      ),
    },
    now: () => now,
  };
  return { service: createSubscriptionRequestService(deps), deps, store };
};

describe("createForClient", () => {
  it("stores an open request for the plan, touching nothing in Stripe", async () => {
    const { service, deps } = setup();

    const created = await service.createForClient({ uid: "ada", ...plan });

    expect(created.id).toBe("sr_new");
    expect(deps.subscriptionRequests.create).toHaveBeenCalledWith({
      uid: "ada",
      planName: "Website care",
      monthlyAmount: 4900,
      currency: "usd",
      status: "open",
      createdAt: now,
    });
  });

  it("refuses a client whose account no longer exists", async () => {
    const { service } = setup({ users: [] });

    await expect(
      service.createForClient({ uid: "ada", ...plan }),
    ).rejects.toThrow(BillingProfileNotFoundError);
  });
});

describe("createForProjectRequest", () => {
  it("bills the request's account and links the request", async () => {
    const { service, deps } = setup({
      projectRequests: [buildProjectRequest({ id: "request-1", uid: "ada" })],
    });

    await service.createForProjectRequest({
      projectRequestId: "request-1",
      ...plan,
    });

    expect(deps.subscriptionRequests.create).toHaveBeenCalledWith(
      expect.objectContaining({ uid: "ada", projectRequestId: "request-1" }),
    );
  });

  it("refuses a guest's request, which has no portal to pay from", async () => {
    const { service } = setup({
      projectRequests: [buildProjectRequest({ id: "request-1", uid: null })],
    });

    await expect(
      service.createForProjectRequest({
        projectRequestId: "request-1",
        ...plan,
      }),
    ).rejects.toThrow(ProjectRequestWithoutAccountError);
  });

  it("refuses an unknown request", async () => {
    const { service } = setup();

    await expect(
      service.createForProjectRequest({ projectRequestId: "missing", ...plan }),
    ).rejects.toThrow(ProjectRequestNotFoundError);
  });
});

describe("cancel", () => {
  it("withdraws an open request", async () => {
    const { service, store } = setup({
      subscriptionRequests: [aSubscriptionRequest()],
    });

    await service.cancel("sr_1");

    expect(store.get("sr_1")).toMatchObject({
      status: "canceled",
      canceledAt: now,
    });
  });

  it("refuses a request whose plan has started", async () => {
    const { service, store } = setup({
      subscriptionRequests: [aSubscriptionRequest({ status: "paid" })],
    });

    await expect(service.cancel("sr_1")).rejects.toThrow(
      SubscriptionRequestClosedError,
    );
    expect(store.get("sr_1")?.status).toBe("paid");
  });

  it("refuses an unknown request", async () => {
    const { service } = setup();

    await expect(service.cancel("missing")).rejects.toThrow(
      SubscriptionRequestNotFoundError,
    );
  });
});
