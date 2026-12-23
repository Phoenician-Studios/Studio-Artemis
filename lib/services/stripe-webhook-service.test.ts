// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createStripeWebhookService } from "@/lib/services/stripe-webhook-service";
import type { ParsedWebhookEvent } from "@/lib/stripe/stripe-gateway";
import type { BillingEvent, BillingOwner } from "@/lib/stripe/webhook-events";
import type {
  Payment,
  PaymentRequest,
  ProjectRequest,
  Subscription,
  SubscriptionRequest,
} from "@/lib/types/models";
import { buildProjectRequest } from "@/tests/support/billing-fixtures";
import { aSubscriptionRequest } from "@/tests/support/portal-fixtures";

const processedAt = new Date("2026-11-01T12:00:00.000Z");
const owner = { uid: "client-uid", customerId: "cus_1" };

const payment: Omit<Payment, "uid"> = {
  id: "cs_1",
  checkoutSessionId: "cs_1",
  invoiceId: null,
  paymentIntentId: "pi_1",
  amount: 475000,
  currency: "usd",
  description: "Project deposit (50%)",
  status: "paid",
  createdAt: new Date("2026-10-31T00:00:00.000Z"),
  source: "stripe",
};

const eventAt = new Date("2026-10-31T00:00:00.000Z");

const subscription: Omit<Subscription, "uid" | "lastEventAt"> = {
  id: "sub_1",
  stripeSubscriptionId: "sub_1",
  plan: "care_pro",
  status: "active",
  currentPeriodEnd: new Date("2026-12-01T00:00:00.000Z"),
};

const billingCycle = {
  anchor: new Date("2026-11-02T00:00:00.000Z"),
  cancelAt: null,
};

const websiteSubscription = {
  ...subscription,
  plan: "website_monthly" as const,
};

const inMemory = <Entity extends { id: string }>(seed: Entity[] = []) => {
  const store = new Map(seed.map((entity) => [entity.id, entity]));
  return {
    store,
    replaceIf: vi.fn(
      async (
        entity: Entity,
        shouldReplace: (stored: Entity | undefined) => boolean,
      ) => {
        if (!shouldReplace(store.get(entity.id))) return false;
        store.set(entity.id, entity);
        return true;
      },
    ),
    upsert: vi.fn(
      async (
        id: string,
        change: (stored: Entity | undefined) => Entity | undefined,
      ) => {
        const changed = change(store.get(id));
        if (changed) store.set(id, changed);
        return changed;
      },
    ),
  };
};

// Portal requests (payment and subscription) change through update().
const inMemoryRequests = <Request extends { id: string }>(seed: Request[]) => {
  const store = new Map(seed.map((request) => [request.id, request]));
  return {
    store,
    update: vi.fn(
      async (id: string, change: (stored: Request) => Request | undefined) => {
        const stored = store.get(id);
        const changed = stored && change(stored);
        if (changed) store.set(id, changed);
        return changed;
      },
    ),
  };
};

// Stands in for the repository's transaction: the request is read when the
// payment is written, never before.
const inMemoryPayments = (
  seed: Payment[],
  requests: Map<string, PaymentRequest>,
) => {
  const payments = inMemory(seed);
  const upsertWithRequest = vi.fn(
    async (
      id: string,
      paymentRequestId: string | undefined,
      change: (
        stored: Payment | undefined,
        request: PaymentRequest | undefined,
      ) => Payment | undefined,
    ) => {
      const request = paymentRequestId
        ? requests.get(paymentRequestId)
        : undefined;
      const changed = change(payments.store.get(id), request);
      if (changed) payments.store.set(id, changed);
      return changed;
    },
  );
  return { store: payments.store, upsertWithRequest };
};

const setup = ({
  payments = [] as Payment[],
  subscriptions = [] as Subscription[],
  paymentRequests = [] as PaymentRequest[],
  subscriptionRequests = [] as SubscriptionRequest[],
  // A guest's project that has since been linked to an account.
  linkedProject = undefined as ProjectRequest | undefined,
} = {}) => {
  let nextEvent: ParsedWebhookEvent;
  const processed = new Set<string>();
  const paymentRequestsRepository = inMemoryRequests(paymentRequests);
  const deps = {
    stripe: {
      parseWebhookEvent: vi.fn(() => nextEvent),
      endSubscriptionAt: vi.fn(async () => undefined),
      syncAutoPayChoice: vi.fn(async () => undefined),
      listCustomPlanEvents: vi.fn(
        async (): Promise<
          Extract<BillingEvent, { kind: "subscription" }>[]
        > => [],
      ),
    },
    payments: inMemoryPayments(payments, paymentRequestsRepository.store),
    subscriptions: inMemory(subscriptions),
    paymentRequests: paymentRequestsRepository,
    subscriptionRequests: inMemoryRequests(subscriptionRequests),
    users: {
      findByStripeCustomerId: vi.fn(async (customerId: string) =>
        customerId === "cus_known"
          ? {
              id: "uid-from-customer",
              email: "known@example.com",
              displayName: null,
              role: "client" as const,
              stripeCustomerId: "cus_known",
              createdAt: processedAt,
            }
          : undefined,
      ),
    },
    projectRequests: {
      findById: vi.fn(async (id: string) =>
        linkedProject?.id === id ? linkedProject : undefined,
      ),
      claimGuestRecords: vi.fn<(id: string) => Promise<void>>(async () => {}),
    },
    stripeEvents: {
      hasProcessed: vi.fn(async (id: string) => processed.has(id)),
      markProcessed: vi.fn(async ({ id }: { id: string }) => {
        processed.add(id);
      }),
    },
    now: () => processedAt,
  };
  const service = createStripeWebhookService(deps);
  const deliver = (
    billingEvent: BillingEvent,
    { id = "evt_1", createdAt = eventAt } = {},
  ) => {
    nextEvent = { id, type: "test.event", createdAt, billingEvent };
    return service.handleEvent("{}", "t=1,v1=signature");
  };
  return { deps, deliver, service };
};

let context: ReturnType<typeof setup>;

beforeEach(() => {
  context = setup();
});

describe("payment requests", () => {
  const openRequest: PaymentRequest = {
    id: "pr_1",
    uid: "client-uid",
    items: [{ description: "Homepage design", amount: 120000 }],
    amount: 120000,
    currency: "usd",
    status: "open",
    createdAt: new Date("2026-10-30T00:00:00.000Z"),
    source: "stripe",
  };

  const requestPayment = (status: Payment["status"]): BillingEvent => ({
    kind: "payment",
    payment: {
      ...payment,
      amount: 120000,
      description: "Homepage design",
      paymentRequestId: "pr_1",
      status,
    },
    owner,
  });

  beforeEach(() => {
    context = setup({ paymentRequests: [openRequest] });
  });

  const storedRequest = () =>
    context.deps.paymentRequests.store.get(openRequest.id);

  it("marks the request paid, with what Stripe charged, and records the payment", async () => {
    const outcome = await context.deliver(requestPayment("paid"));

    expect(outcome).toEqual({ status: "processed" });
    expect(storedRequest()).toEqual({
      ...openRequest,
      status: "paid",
      checkoutSessionId: "cs_1",
      paidAt: eventAt,
      paidAmount: 120000,
    });
    expect(context.deps.payments.store.get("cs_1")).toMatchObject({
      uid: "client-uid",
      paymentRequestId: "pr_1",
      status: "paid",
    });
  });

  it("never changes a request the studio recorded", async () => {
    const recorded: PaymentRequest = {
      ...openRequest,
      status: "paid",
      source: "manual",
      paidAt: new Date("2025-03-14T00:00:00.000Z"),
      paidAmount: 120000,
    };
    context = setup({ paymentRequests: [recorded] });

    await context.deliver(requestPayment("failed"));

    expect(storedRequest()).toEqual(recorded);
  });

  it("keeps the first payment date when the same payment is replayed", async () => {
    await context.deliver(requestPayment("paid"), { id: "evt_1" });
    await context.deliver(requestPayment("paid"), {
      id: "evt_2",
      createdAt: new Date("2026-11-05T00:00:00.000Z"),
    });

    expect(storedRequest()?.paidAt).toEqual(eventAt);
  });

  it("holds the request as processing while a bank debit clears, then pays it", async () => {
    await context.deliver(requestPayment("pending"), { id: "evt_1" });
    expect(storedRequest()?.status).toBe("processing");

    await context.deliver(requestPayment("paid"), { id: "evt_2" });
    expect(storedRequest()?.status).toBe("paid");
  });

  it("reopens the request when the bank debit fails", async () => {
    await context.deliver(requestPayment("pending"), { id: "evt_1" });
    await context.deliver(requestPayment("failed"), { id: "evt_2" });

    expect(storedRequest()).toEqual({
      ...openRequest,
      failedCheckoutSessionIds: ["cs_1"],
    });
  });

  it("keeps the request open when the failure arrives before the pending event", async () => {
    await context.deliver(requestPayment("failed"), { id: "evt_1" });
    await context.deliver(requestPayment("pending"), { id: "evt_2" });

    expect(storedRequest()?.status).toBe("open");
  });

  // An admin can move the request to another project after Checkout
  // started, so the metadata's project may be out of date.
  describe("after the request moved to another project", () => {
    const movedPayment = (
      status: Payment["status"],
      eventOwner: BillingOwner = owner,
    ): BillingEvent => ({
      kind: "payment",
      payment: {
        ...payment,
        amount: 120000,
        description: "Homepage design",
        paymentRequestId: "pr_1",
        projectRequestId: "req_old",
        status,
      },
      owner: eventOwner,
    });

    it("files a new payment under the request's current project", async () => {
      context = setup({
        paymentRequests: [{ ...openRequest, projectRequestId: "req_new" }],
      });

      await context.deliver(movedPayment("paid"));

      expect(context.deps.payments.store.get("cs_1")?.projectRequestId).toBe(
        "req_new",
      );
    });

    // The move lands while the webhook looks up the client, after any read
    // made ahead of the payment write.
    it("files a new payment under the project the request moved to mid-delivery", async () => {
      context = setup({
        paymentRequests: [{ ...openRequest, projectRequestId: "req_old" }],
      });
      context.deps.users.findByStripeCustomerId.mockImplementationOnce(
        async () => {
          context.deps.paymentRequests.store.set(openRequest.id, {
            ...openRequest,
            projectRequestId: "req_new",
          });
          return undefined;
        },
      );

      await context.deliver(
        movedPayment("paid", { uid: null, customerId: "cus_guest" }),
      );

      expect(context.deps.payments.store.get("cs_1")?.projectRequestId).toBe(
        "req_new",
      );
    });

    it("ignores a guest's payment whose request has left every project", async () => {
      context = setup({ paymentRequests: [openRequest] });

      const outcome = await context.deliver(
        movedPayment("paid", { uid: null, customerId: "cus_guest" }),
      );

      expect(outcome).toEqual({
        status: "ignored",
        reason: expect.any(String),
      });
      expect(context.deps.payments.store.size).toBe(0);
      expect(context.deps.paymentRequests.update).not.toHaveBeenCalled();
    });

    it("leaves a new payment off any project when the request has none", async () => {
      await context.deliver(movedPayment("paid"));

      expect(
        context.deps.payments.store.get("cs_1")?.projectRequestId,
      ).toBeUndefined();
    });

    it("keeps a stored payment on the project it was moved to", async () => {
      // The request is gone, so only the stored payment knows the move.
      context = setup({
        payments: [
          {
            ...payment,
            uid: "client-uid",
            paymentRequestId: "pr_1",
            projectRequestId: "req_new",
            status: "pending",
          },
        ],
      });

      await context.deliver(movedPayment("paid"));

      expect(context.deps.payments.store.get("cs_1")).toMatchObject({
        status: "paid",
        projectRequestId: "req_new",
      });
    });
  });

  it("still records a payment whose request no longer exists", async () => {
    context = setup();

    expect(await context.deliver(requestPayment("paid"))).toEqual({
      status: "processed",
    });
    expect(context.deps.payments.store.get("cs_1")?.status).toBe("paid");
  });
});

describe("fixed-term plans", () => {
  it("ends a pay-monthly website after its 12 payments", async () => {
    await context.deliver({
      kind: "subscription",
      subscription: websiteSubscription,
      billingCycle,
      owner,
    });

    expect(context.deps.stripe.endSubscriptionAt).toHaveBeenCalledWith({
      subscriptionId: "sub_1",
      endsAt: new Date("2027-11-02T00:00:00.000Z"),
    });
  });

  it("leaves a cancellation that is already scheduled alone", async () => {
    await context.deliver({
      kind: "subscription",
      subscription: websiteSubscription,
      billingCycle: { ...billingCycle, cancelAt: new Date("2027-11-02") },
      owner,
    });

    expect(context.deps.stripe.endSubscriptionAt).not.toHaveBeenCalled();
  });

  it("does not schedule an end for an ended subscription", async () => {
    await context.deliver({
      kind: "subscription",
      subscription: { ...websiteSubscription, status: "canceled" },
      billingCycle,
      owner,
    });

    expect(context.deps.stripe.endSubscriptionAt).not.toHaveBeenCalled();
  });

  it("leaves open-ended plans running", async () => {
    await context.deliver({
      kind: "subscription",
      subscription,
      billingCycle,
      owner,
    });

    expect(context.deps.stripe.endSubscriptionAt).not.toHaveBeenCalled();
  });
});

describe("auto pay", () => {
  const running = { ...subscription, autoPay: true };

  it("syncs a running plan whose event shows the client's choice not yet applied", async () => {
    await context.deliver({
      kind: "subscription",
      subscription: running,
      billingCycle,
      owner,
      autoPayChoice: false,
    });

    expect(context.deps.stripe.syncAutoPayChoice).toHaveBeenCalledWith("sub_1");
  });

  it("waits for the first payment before switching", async () => {
    await context.deliver({
      kind: "subscription",
      subscription: { ...running, status: "incomplete" },
      billingCycle,
      owner,
      autoPayChoice: false,
    });

    expect(context.deps.stripe.syncAutoPayChoice).not.toHaveBeenCalled();
  });

  it("leaves a plan alone once Stripe matches the client's choice", async () => {
    await context.deliver({
      kind: "subscription",
      subscription: { ...running, autoPay: false },
      billingCycle,
      owner,
      autoPayChoice: false,
    });

    expect(context.deps.stripe.syncAutoPayChoice).not.toHaveBeenCalled();
  });

  it("leaves plans started before clients could choose on auto pay", async () => {
    await context.deliver({
      kind: "subscription",
      subscription: running,
      billingCycle,
      owner,
    });

    expect(context.deps.stripe.syncAutoPayChoice).not.toHaveBeenCalled();
  });

  it("ignores the choice on a stale event", async () => {
    await context.deliver(
      { kind: "subscription", subscription: running, billingCycle, owner },
      { id: "evt_new", createdAt: new Date("2026-11-05T00:00:00.000Z") },
    );
    await context.deliver({
      kind: "subscription",
      subscription: running,
      billingCycle,
      owner,
      autoPayChoice: false,
    });

    expect(context.deps.stripe.syncAutoPayChoice).not.toHaveBeenCalled();
  });
});

describe("custom plans", () => {
  it("keeps a guest's plan on its project request so the admin can manage it", async () => {
    await context.deliver({
      kind: "subscription",
      subscription: {
        ...subscription,
        plan: "custom",
        name: "Website care",
        projectRequestId: "request-1",
      },
      billingCycle,
      owner: { uid: null, customerId: "cus_guest" },
    });

    expect(context.deps.subscriptions.store.get("sub_1")).toMatchObject({
      uid: null,
      projectRequestId: "request-1",
    });
  });

  it("records the admin-priced plan for its owner and leaves it open-ended", async () => {
    const customPlan = {
      ...subscription,
      plan: "custom" as const,
      name: "Website care",
      monthlyAmount: 8000,
    };

    await context.deliver({
      kind: "subscription",
      subscription: customPlan,
      billingCycle,
      owner,
    });

    expect(context.deps.subscriptions.store.get("sub_1")).toEqual({
      ...customPlan,
      uid: "client-uid",
      lastEventAt: eventAt,
    });
    expect(context.deps.stripe.endSubscriptionAt).not.toHaveBeenCalled();
  });
});

describe("subscription requests", () => {
  const customPlan = {
    ...subscription,
    plan: "custom" as const,
    name: "Website care",
    monthlyAmount: 4900,
  };

  const deliverPlan = (
    status: Subscription["status"],
    { id = "evt_1", subscriptionRequestId = "sr_1" } = {},
  ) =>
    context.deliver(
      {
        kind: "subscription",
        subscription: { ...customPlan, status },
        billingCycle,
        owner,
        subscriptionRequestId,
      },
      { id },
    );

  const storedRequest = () =>
    context.deps.subscriptionRequests.store.get("sr_1");

  beforeEach(() => {
    context = setup({
      subscriptionRequests: [aSubscriptionRequest({ uid: "client-uid" })],
    });
  });

  it("fulfils the request once the plan is active and records the plan", async () => {
    await expect(deliverPlan("active")).resolves.toEqual({
      status: "processed",
    });

    expect(storedRequest()).toMatchObject({
      status: "paid",
      subscriptionId: "sub_1",
      paidAt: eventAt,
    });
    expect(context.deps.subscriptions.store.get("sub_1")).toMatchObject({
      plan: "custom",
      name: "Website care",
    });
  });

  it("changes nothing on a replayed or later event", async () => {
    await deliverPlan("active");
    await deliverPlan("active", { id: "evt_2" });
    await deliverPlan("canceled", { id: "evt_3" });

    expect(storedRequest()).toMatchObject({ status: "paid", paidAt: eventAt });
  });

  it("holds the request while the first payment clears, then fulfils it", async () => {
    await deliverPlan("incomplete");
    expect(storedRequest()?.status).toBe("processing");

    await deliverPlan("active", { id: "evt_2" });
    expect(storedRequest()?.status).toBe("paid");
  });

  it("reopens the request when the first payment never clears", async () => {
    await deliverPlan("incomplete");
    await deliverPlan("incomplete_expired", { id: "evt_2" });

    expect(storedRequest()).toMatchObject({
      status: "open",
      failedSubscriptionIds: ["sub_1"],
    });
  });

  it("settles the request even when the plan event itself is stale", async () => {
    context = setup({
      subscriptions: [
        {
          ...customPlan,
          uid: "client-uid",
          lastEventAt: new Date("2026-12-01T00:00:00.000Z"),
        },
      ],
      subscriptionRequests: [aSubscriptionRequest({ uid: "client-uid" })],
    });

    await deliverPlan("active");

    expect(storedRequest()?.status).toBe("paid");
  });

  it("still records a plan whose request no longer exists", async () => {
    await deliverPlan("active", { subscriptionRequestId: "sr_missing" });

    expect(context.deps.subscriptions.store.get("sub_1")).toBeDefined();
  });
});

describe("handleEvent", () => {
  it("passes the raw payload and signature to verification", async () => {
    await context.deliver({ kind: "ignored", reason: "test" });

    expect(context.deps.stripe.parseWebhookEvent).toHaveBeenCalledWith(
      "{}",
      "t=1,v1=signature",
    );
  });

  it("records a payment for its owner and marks the event processed", async () => {
    const outcome = await context.deliver({ kind: "payment", payment, owner });

    expect(outcome).toEqual({ status: "processed" });
    expect(context.deps.payments.store.get("cs_1")).toEqual({
      ...payment,
      uid: "client-uid",
    });
    expect(context.deps.stripeEvents.markProcessed).toHaveBeenCalledWith({
      id: "evt_1",
      type: "test.event",
      processedAt,
    });
  });

  it("records a subscription for its owner", async () => {
    await context.deliver({
      kind: "subscription",
      subscription,
      billingCycle,
      owner,
    });

    expect(context.deps.subscriptions.store.get("sub_1")).toEqual({
      ...subscription,
      uid: "client-uid",
      lastEventAt: eventAt,
    });
  });

  it("skips an event it has already processed", async () => {
    await context.deliver({ kind: "payment", payment, owner });
    context.deps.payments.upsertWithRequest.mockClear();

    const outcome = await context.deliver({ kind: "payment", payment, owner });

    expect(outcome).toEqual({ status: "duplicate" });
    expect(context.deps.payments.upsertWithRequest).not.toHaveBeenCalled();
  });

  it("finds the owner from the Stripe customer when metadata has no uid", async () => {
    await context.deliver({
      kind: "payment",
      payment,
      owner: { uid: null, customerId: "cus_known" },
    });

    expect(context.deps.payments.store.get("cs_1")?.uid).toBe(
      "uid-from-customer",
    );
  });

  it("ignores, but still marks, an event with no app user behind it", async () => {
    const outcome = await context.deliver({
      kind: "payment",
      payment,
      owner: { uid: null, customerId: "cus_stranger" },
    });

    expect(outcome).toEqual({ status: "ignored", reason: expect.any(String) });
    expect(context.deps.payments.store.size).toBe(0);
    expect(context.deps.stripeEvents.markProcessed).toHaveBeenCalled();
  });

  it("records a project request's payment even when the client has no account", async () => {
    const outcome = await context.deliver({
      kind: "payment",
      payment: { ...payment, projectRequestId: "request-1" },
      owner: { uid: null, customerId: "cus_guest" },
    });

    expect(outcome).toEqual({ status: "processed" });
    expect(context.deps.payments.store.get("cs_1")).toEqual({
      ...payment,
      projectRequestId: "request-1",
      uid: null,
    });
  });

  // A guest pays through an admin's link, then their request moves to the
  // account they create. Stripe still knows them only as a guest.
  it("files a guest's late payment under the account their project moved to", async () => {
    context = setup({
      linkedProject: buildProjectRequest({ uid: "linked-uid" }),
    });

    await context.deliver({
      kind: "payment",
      payment: { ...payment, projectRequestId: "request-1" },
      owner: { uid: null, customerId: "cus_guest" },
    });

    expect(context.deps.payments.store.get("cs_1")).toMatchObject({
      uid: "linked-uid",
    });
  });

  it.each<[string, BillingEvent]>([
    [
      "payment",
      {
        kind: "payment",
        payment: { ...payment, projectRequestId: "request-1" },
        owner: { uid: null, customerId: "cus_guest" },
      },
    ],
    [
      "plan",
      {
        kind: "subscription",
        subscription: {
          ...subscription,
          plan: "custom",
          name: "Website care",
          projectRequestId: "request-1",
        },
        billingCycle,
        owner: { uid: null, customerId: "cus_guest" },
      },
    ],
  ])(
    "claims a guest's %s after storing it, in case the project was just linked",
    async (_case, event) => {
      await context.deliver(event);

      expect(
        context.deps.projectRequests.claimGuestRecords,
      ).toHaveBeenCalledExactlyOnceWith("request-1");
    },
  );

  it("settles the pending payment an admin's link created", async () => {
    context = setup({
      payments: [
        {
          ...payment,
          uid: null,
          projectRequestId: "request-1",
          paymentIntentId: null,
          status: "pending",
        },
      ],
    });

    await context.deliver({
      kind: "payment",
      payment: { ...payment, projectRequestId: "request-1" },
      owner: { uid: null, customerId: "cus_guest" },
    });

    expect(context.deps.payments.store.get("cs_1")?.status).toBe("paid");
  });

  // Manual payments have generated ids, so this is only a guard: whatever
  // Stripe sends, an admin's record stays as they wrote it.
  it("never overwrites a payment the studio recorded", async () => {
    const recorded: Payment = {
      ...payment,
      uid: "client-uid",
      checkoutSessionId: null,
      paymentIntentId: null,
      source: "manual",
    };
    context = setup({ payments: [recorded] });

    const outcome = await context.deliver({
      kind: "payment",
      payment: { ...payment, status: "refunded" },
      owner,
    });

    expect(outcome).toEqual({ status: "ignored", reason: expect.any(String) });
    expect(context.deps.payments.store.get("cs_1")).toEqual(recorded);
  });

  it("does not mark an event whose write failed, so Stripe retries it", async () => {
    context.deps.payments.upsertWithRequest.mockRejectedValueOnce(
      new Error("Firestore down"),
    );

    await expect(
      context.deliver({ kind: "payment", payment, owner }),
    ).rejects.toThrow("Firestore down");
    expect(context.deps.stripeEvents.markProcessed).not.toHaveBeenCalled();
  });

  it("never downgrades a paid payment when a late failure arrives", async () => {
    context = setup({ payments: [{ ...payment, uid: "client-uid" }] });

    const outcome = await context.deliver({
      kind: "payment",
      payment: { ...payment, status: "failed" },
      owner,
    });

    expect(outcome.status).toBe("ignored");
    expect(context.deps.payments.store.get("cs_1")?.status).toBe("paid");
  });

  it("keeps a failed async payment failed when the earlier pending arrives late", async () => {
    context = setup({
      payments: [{ ...payment, status: "failed", uid: "client-uid" }],
    });

    const outcome = await context.deliver({
      kind: "payment",
      payment: { ...payment, status: "pending" },
      owner,
    });

    expect(outcome.status).toBe("ignored");
    expect(context.deps.payments.store.get("cs_1")?.status).toBe("failed");
  });

  it("lets a failed invoice payment become paid on a later retry", async () => {
    context = setup({
      payments: [{ ...payment, status: "failed", uid: "client-uid" }],
    });

    await context.deliver({ kind: "payment", payment, owner });

    expect(context.deps.payments.store.get("cs_1")?.status).toBe("paid");
  });

  it("never revives a canceled subscription from a late update", async () => {
    context = setup({
      subscriptions: [
        {
          ...subscription,
          status: "canceled",
          uid: "client-uid",
          lastEventAt: eventAt,
        },
      ],
    });

    const outcome = await context.deliver({
      kind: "subscription",
      subscription,
      billingCycle,
      owner,
    });

    expect(outcome.status).toBe("ignored");
    expect(context.deps.subscriptions.store.get("sub_1")?.status).toBe(
      "canceled",
    );
  });

  it("skips a subscription event older than the one already applied", async () => {
    context = setup({
      subscriptions: [
        { ...subscription, uid: "client-uid", lastEventAt: eventAt },
      ],
    });

    const outcome = await context.deliver(
      {
        kind: "subscription",
        subscription: { ...subscription, status: "past_due" },
        billingCycle,
        owner,
      },
      { createdAt: new Date(eventAt.getTime() - 1000) },
    );

    expect(outcome.status).toBe("ignored");
    expect(context.deps.subscriptions.store.get("sub_1")?.status).toBe(
      "active",
    );
  });

  it("applies a subscription event from the same second or later", async () => {
    context = setup({
      subscriptions: [
        { ...subscription, uid: "client-uid", lastEventAt: eventAt },
      ],
    });

    await context.deliver({
      kind: "subscription",
      subscription: { ...subscription, status: "past_due" },
      billingCycle,
      owner,
    });

    expect(context.deps.subscriptions.store.get("sub_1")?.status).toBe(
      "past_due",
    );
  });
});

describe("syncCustomPlans", () => {
  it("stores every custom plan Stripe holds, guests' included", async () => {
    const guestPlan = {
      ...subscription,
      id: "sub_guest",
      stripeSubscriptionId: "sub_guest",
      plan: "custom" as const,
      name: "Website care",
      projectRequestId: "request-1",
    };
    context.deps.stripe.listCustomPlanEvents.mockResolvedValue([
      {
        kind: "subscription",
        subscription: guestPlan,
        billingCycle,
        owner: { uid: null, customerId: "cus_guest" },
      },
    ]);

    expect(await context.service.syncCustomPlans()).toEqual({ synced: 1 });
    expect(context.deps.subscriptions.store.get("sub_guest")).toEqual({
      ...guestPlan,
      uid: null,
      lastEventAt: processedAt,
    });
  });
});
