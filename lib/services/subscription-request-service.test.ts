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
import {
  ProjectOfAnotherClientError,
  RequestCheckoutStartedError,
  StripePlanProjectLockedError,
  StripeRequestReadOnlyError,
} from "@/lib/services/request-edit-errors";
import { createRequestEditGuards } from "@/lib/services/request-edit-guards";
import type { ProjectRequestCheckout } from "@/lib/stripe/stripe-gateway";
import type {
  NewSubscriptionRequest,
  ProjectRequest,
  SubscriptionRequest,
  User,
} from "@/lib/types/models";
import { subscriptionRequestSchema } from "@/lib/validation/subscription-request";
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
  checkouts = [] as ProjectRequestCheckout[],
} = {}) => {
  const store = new Map(
    subscriptionRequests.map((request) => [request.id, request]),
  );
  const findUser = vi.fn(async (uid: string) =>
    users.find(({ id }) => id === uid),
  );
  const findProject = vi.fn(async (id: string) =>
    projectRequests.find((request) => request.id === id),
  );
  const stripe = {
    listPortalRequestCheckouts: vi.fn(
      async (): Promise<ProjectRequestCheckout[]> => checkouts,
    ),
  };
  const deps = {
    subscriptionRequests: {
      create: vi.fn(async (data: NewSubscriptionRequest) => {
        const created = {
          ...subscriptionRequestSchema.parse(data),
          id: "sr_new",
        };
        store.set(created.id, created);
        return created;
      }),
      findById: vi.fn(async (id: string) => store.get(id)),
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
    users: { findById: findUser },
    projectRequests: { findById: findProject },
    guards: createRequestEditGuards({
      users: { findById: findUser },
      projectRequests: { findById: findProject },
      stripe,
    }),
    now: () => now,
  };
  return {
    service: createSubscriptionRequestService(deps),
    deps,
    store,
    stripe,
  };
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
      source: "stripe",
    });
  });

  it("keeps which monthly service the request starts", async () => {
    const { service } = setup();

    const created = await service.createForClient({
      uid: "ada",
      plan: "care_pro",
      planName: "Care Pro",
      monthlyAmount: 7900,
    });

    expect(created.plan).toBe("care_pro");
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

describe("createForClient with a history", () => {
  const started = new Date("2025-06-01T00:00:00.000Z");
  const ended = new Date("2026-02-01T00:00:00.000Z");

  it("records a plan running outside Stripe since a past day", async () => {
    const { service, store } = setup();

    await service.createForClient({
      uid: "ada",
      ...plan,
      history: {
        date: started,
        status: "paid",
        currency: "gbp",
        endedOn: undefined,
      },
    });

    expect(store.get("sr_new")).toMatchObject({
      status: "paid",
      source: "manual",
      currency: "gbp",
      createdAt: started,
      paidAt: started,
    });
    expect(store.get("sr_new")?.canceledAt).toBeUndefined();
  });

  it("records a plan that ran outside Stripe and ended", async () => {
    const { service, store } = setup();

    await service.createForClient({
      uid: "ada",
      ...plan,
      history: {
        date: started,
        status: "canceled",
        currency: "usd",
        endedOn: ended,
      },
    });

    expect(store.get("sr_new")).toMatchObject({
      status: "canceled",
      source: "manual",
      paidAt: started,
      canceledAt: ended,
    });
  });

  it("dates an open plan request on a past day", async () => {
    const { service, store } = setup();

    await service.createForClient({
      uid: "ada",
      ...plan,
      history: {
        date: started,
        status: "open",
        currency: "usd",
        endedOn: undefined,
      },
    });

    expect(store.get("sr_new")).toMatchObject({
      status: "open",
      source: "stripe",
      createdAt: started,
    });
  });
});

describe("update", () => {
  const started = new Date("2025-06-01T00:00:00.000Z");
  const ended = new Date("2026-02-01T00:00:00.000Z");
  const customer: User = { ...client, stripeCustomerId: "cus_ada" };
  const openRequest = aSubscriptionRequest({ uid: "ada" });
  const manualPlan = aSubscriptionRequest({
    uid: "ada",
    status: "paid",
    source: "manual",
    paidAt: started,
    createdAt: started,
  });

  // The subscription and its invoices carry the project from Stripe's
  // metadata, so moving the request would split it from its money.
  it("refuses to move a plan Stripe started to another project", async () => {
    const stripePlan = aSubscriptionRequest({
      status: "paid",
      subscriptionId: "sub_1",
      projectRequestId: "req_1",
    });
    const { service, store } = setup({
      subscriptionRequests: [stripePlan],
      projectRequests: [buildProjectRequest({ id: "req_2", uid: "ada" })],
    });

    await expect(
      service.update("sr_1", { projectRequestId: "req_2" }),
    ).rejects.toThrow(StripePlanProjectLockedError);
    await expect(
      service.update("sr_1", { projectRequestId: null }),
    ).rejects.toThrow(StripePlanProjectLockedError);
    expect(store.get("sr_1")).toEqual(stripePlan);
  });

  it("refuses a move when a failed Checkout already tied the plan to Stripe", async () => {
    const { service } = setup({
      subscriptionRequests: [
        aSubscriptionRequest({ failedSubscriptionIds: ["sub_failed"] }),
      ],
      projectRequests: [buildProjectRequest({ id: "req_1", uid: "ada" })],
    });

    await expect(
      service.update("sr_1", { projectRequestId: "req_1" }),
    ).rejects.toThrow(StripePlanProjectLockedError);
  });

  it("saves a Stripe plan whose project stays the same", async () => {
    const stripePlan = aSubscriptionRequest({
      status: "paid",
      subscriptionId: "sub_1",
      projectRequestId: "req_1",
    });
    const { service, store } = setup({
      subscriptionRequests: [stripePlan],
      projectRequests: [buildProjectRequest({ id: "req_1", uid: "ada" })],
    });

    await service.update("sr_1", { projectRequestId: "req_1" });

    expect(store.get("sr_1")).toEqual(stripePlan);
  });

  it("refuses to move an open plan while the client has a Checkout open", async () => {
    const { service } = setup({
      users: [customer],
      subscriptionRequests: [openRequest],
      projectRequests: [buildProjectRequest({ id: "req_1", uid: "ada" })],
      checkouts: [{ id: "cs_1", status: "open" }],
    });

    await expect(
      service.update("sr_1", { projectRequestId: "req_1" }),
    ).rejects.toThrow(RequestCheckoutStartedError);
  });

  it("moves a manual plan to another of the client's projects", async () => {
    const { service, store } = setup({
      subscriptionRequests: [manualPlan],
      projectRequests: [buildProjectRequest({ id: "req_1", uid: "ada" })],
    });

    await service.update("sr_1", { projectRequestId: "req_1" });

    expect(store.get("sr_1")?.projectRequestId).toBe("req_1");
  });

  it("refuses a project of another client", async () => {
    const { service } = setup({
      subscriptionRequests: [openRequest],
      projectRequests: [buildProjectRequest({ id: "req_2", uid: "grace" })],
    });

    await expect(
      service.update("sr_1", { projectRequestId: "req_2" }),
    ).rejects.toThrow(ProjectOfAnotherClientError);
  });

  it("keeps the amount of a Stripe-backed plan", async () => {
    const { service } = setup({
      subscriptionRequests: [
        aSubscriptionRequest({ status: "processing", subscriptionId: "sub_1" }),
      ],
    });

    await expect(
      service.update("sr_1", { projectRequestId: null, amount: 9900 }),
    ).rejects.toThrow(StripeRequestReadOnlyError);
  });

  it("changes every field of a manual plan, ending it", async () => {
    const { service, store, stripe } = setup({
      subscriptionRequests: [manualPlan],
    });

    await service.update("sr_1", {
      projectRequestId: null,
      description: "Hosting",
      amount: 9900,
      history: {
        date: started,
        status: "canceled",
        currency: "eur",
        endedOn: ended,
      },
    });

    expect(store.get("sr_1")).toMatchObject({
      planName: "Hosting",
      monthlyAmount: 9900,
      currency: "eur",
      status: "canceled",
      createdAt: started,
      paidAt: started,
      canceledAt: ended,
    });
    expect(stripe.listPortalRequestCheckouts).not.toHaveBeenCalled();
  });

  it("refuses a new amount while the client has a Checkout open", async () => {
    const { service } = setup({
      users: [customer],
      subscriptionRequests: [openRequest],
      checkouts: [{ id: "cs_1", status: "open" }],
    });

    await expect(
      service.update("sr_1", { projectRequestId: null, amount: 9900 }),
    ).rejects.toThrow(RequestCheckoutStartedError);
  });

  it("changes an open plan's amount once Stripe confirms no Checkout", async () => {
    const { service, store, stripe } = setup({
      users: [customer],
      subscriptionRequests: [openRequest],
    });

    await service.update("sr_1", { projectRequestId: null, amount: 9900 });

    expect(store.get("sr_1")?.monthlyAmount).toBe(9900);
    expect(stripe.listPortalRequestCheckouts).toHaveBeenCalledWith(
      "cus_ada",
      "subscriptionRequestId",
      "sr_1",
    );
  });

  it("reports a plan request that no longer exists", async () => {
    const { service } = setup();

    await expect(
      service.update("sr_gone", { projectRequestId: null }),
    ).rejects.toThrow(SubscriptionRequestNotFoundError);
  });
});
