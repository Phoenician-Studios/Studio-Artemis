// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import {
  requestPaymentSync,
  type RequestPaymentSync,
} from "@/lib/payment-requests/request-payment";
import { BillingProfileNotFoundError } from "@/lib/services/billing-service";
import {
  PaymentRequestClosedError,
  PaymentRequestNotFoundError,
  ProjectRequestWithoutAccountError,
  WorkItemAlreadyBilledError,
  WorkItemOfAnotherClientError,
} from "@/lib/services/payment-request-errors";
import { createPaymentRequestService } from "@/lib/services/payment-request-service";
import { ProjectRequestNotFoundError } from "@/lib/services/project-request-errors";
import { WorkItemNotFoundError } from "@/lib/services/work-item-errors";
import {
  ProjectOfAnotherClientError,
  RequestCheckoutStartedError,
  RequestCheckoutUnknownError,
  StripeRequestReadOnlyError,
} from "@/lib/services/request-edit-errors";
import { createRequestEditGuards } from "@/lib/services/request-edit-guards";
import type { ProjectRequestCheckout } from "@/lib/stripe/stripe-gateway";
import type {
  NewPaymentRequest,
  Payment,
  PaymentRequest,
  ProjectRequest,
  User,
  WorkItem,
} from "@/lib/types/models";
import { paymentRequestSchema } from "@/lib/validation/payment-request";
import { buildProjectRequest } from "@/tests/support/billing-fixtures";
import {
  aPayment,
  aPaymentRequest,
  aWorkItem,
} from "@/tests/support/portal-fixtures";

const now = new Date("2026-11-01T12:00:00.000Z");

const client: User = {
  id: "ada",
  email: "ada@example.com",
  displayName: "Ada Lovelace",
  role: "client",
  stripeCustomerId: null,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
};

const items = [
  { description: "Homepage design", amount: 120000 },
  { description: "Booking integration", amount: 80000 },
];

const setup = ({
  users = [client],
  projectRequests = [] as ProjectRequest[],
  paymentRequests = [] as PaymentRequest[],
  payments = [] as Payment[],
  workItems = [] as WorkItem[],
  checkouts = [] as ProjectRequestCheckout[],
} = {}) => {
  const store = new Map(
    paymentRequests.map((request) => [request.id, request]),
  );
  const paymentStore = new Map(
    payments.map((payment) => [payment.id, payment]),
  );
  const updateRequest = async (
    id: string,
    change: (stored: PaymentRequest) => PaymentRequest | undefined,
  ) => {
    const stored = store.get(id);
    const changed = stored && change(stored);
    if (changed) store.set(id, changed);
    return changed;
  };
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
    paymentRequests: {
      create: vi.fn(async (data: NewPaymentRequest) => {
        const created = { ...paymentRequestSchema.parse(data), id: "pr_new" };
        store.set(created.id, created);
        return created;
      }),
      findById: vi.fn(async (id: string) => store.get(id)),
      update: vi.fn(updateRequest),
      // Like the repository, the request's payments follow its project and
      // its own payment follows the request.
      updateWithPayments: vi.fn(
        async (
          id: string,
          change: (stored: PaymentRequest) => PaymentRequest | undefined,
          sync: RequestPaymentSync,
        ) => {
          const changed = await updateRequest(id, change);
          if (!changed) return changed;
          for (const linked of paymentStore.values()) {
            if (linked.paymentRequestId !== id) continue;
            paymentStore.set(linked.id, {
              ...linked,
              projectRequestId: changed.projectRequestId,
            });
          }
          const ownId = sync.paymentIdOf(id);
          const payment = sync.paymentOf(changed);
          if (payment) paymentStore.set(ownId, { ...payment, id: ownId });
          else paymentStore.delete(ownId);
          return changed;
        },
      ),
      listByUid: vi.fn(async (uid: string) =>
        [...store.values()].filter((request) => request.uid === uid),
      ),
    },
    workItems: {
      findByIds: vi.fn(async (ids: readonly string[]) =>
        ids.map((id) => workItems.find((item) => item.id === id)),
      ),
    },
    users: { findById: findUser },
    projectRequests: { findById: findProject },
    manualPayments: { syncRequestPayment: vi.fn(async () => {}) },
    guards: createRequestEditGuards({
      users: { findById: findUser },
      projectRequests: { findById: findProject },
      stripe,
    }),
    now: () => now,
  };
  return {
    service: createPaymentRequestService(deps),
    deps,
    store,
    paymentStore,
    stripe,
  };
};

describe("createForClient", () => {
  it("stores an open request totalling its services", async () => {
    const { service, deps } = setup();

    const created = await service.createForClient({
      uid: "ada",
      items,
      note: "Due before kickoff.",
    });

    expect(created.id).toBe("pr_new");
    expect(deps.paymentRequests.create).toHaveBeenCalledWith({
      uid: "ada",
      items,
      amount: 200000,
      currency: "usd",
      note: "Due before kickoff.",
      status: "open",
      createdAt: now,
      source: "stripe",
    });
  });

  it("leaves the note out when there is none", async () => {
    const { service, deps } = setup();

    await service.createForClient({ uid: "ada", items });

    expect(deps.paymentRequests.create.mock.calls[0]?.[0]).not.toHaveProperty(
      "note",
    );
  });

  it("refuses a client whose account no longer exists", async () => {
    const { service } = setup({ users: [] });

    await expect(
      service.createForClient({ uid: "ada", items }),
    ).rejects.toThrow(BillingProfileNotFoundError);
  });
});

describe("createForClient with work items", () => {
  const header = aWorkItem({ id: "wi_header", uid: "ada" });
  const footer = aWorkItem({ id: "wi_footer", uid: "ada" });

  it("stores the work items the request bills", async () => {
    const { service, deps } = setup({ workItems: [header, footer] });

    await service.createForClient({
      uid: "ada",
      items,
      workItemIds: ["wi_header", "wi_footer"],
    });

    expect(deps.paymentRequests.create).toHaveBeenCalledWith(
      expect.objectContaining({ workItemIds: ["wi_header", "wi_footer"] }),
    );
  });

  it("refuses an item that no longer exists", async () => {
    const { service, deps } = setup({ workItems: [header] });

    await expect(
      service.createForClient({
        uid: "ada",
        items,
        workItemIds: ["wi_header", "wi_gone"],
      }),
    ).rejects.toThrow(WorkItemNotFoundError);
    expect(deps.paymentRequests.create).not.toHaveBeenCalled();
  });

  it("refuses another client's item", async () => {
    const { service, deps } = setup({
      workItems: [aWorkItem({ id: "wi_grace", uid: "grace" })],
    });

    await expect(
      service.createForClient({ uid: "ada", items, workItemIds: ["wi_grace"] }),
    ).rejects.toThrow(WorkItemOfAnotherClientError);
    expect(deps.paymentRequests.create).not.toHaveBeenCalled();
  });

  it.each(["open", "processing", "paid"] as const)(
    "refuses an item already on a %s request",
    async (status) => {
      const { service, deps } = setup({
        workItems: [header],
        paymentRequests: [
          aPaymentRequest({ id: "pr_old", status, workItemIds: ["wi_header"] }),
        ],
      });

      const creating = service.createForClient({
        uid: "ada",
        items,
        workItemIds: ["wi_header"],
      });

      await expect(creating).rejects.toThrow(WorkItemAlreadyBilledError);
      await expect(creating).rejects.toMatchObject({
        status: status === "paid" ? "paid" : "billed",
      });
      expect(deps.paymentRequests.create).not.toHaveBeenCalled();
    },
  );

  it("bills an item again once its request was canceled", async () => {
    const { service, deps } = setup({
      workItems: [header],
      paymentRequests: [
        aPaymentRequest({ status: "canceled", workItemIds: ["wi_header"] }),
      ],
    });

    await service.createForClient({
      uid: "ada",
      items,
      workItemIds: ["wi_header"],
    });

    expect(deps.paymentRequests.create).toHaveBeenCalled();
  });

  it("reads no work items when the request bills none", async () => {
    const { service, deps } = setup();

    await service.createForClient({ uid: "ada", items });

    expect(deps.workItems.findByIds).not.toHaveBeenCalled();
    expect(deps.paymentRequests.create.mock.calls[0]?.[0]).not.toHaveProperty(
      "workItemIds",
    );
  });
});

describe("createForProjectRequest", () => {
  it("bills the request's account and links the request", async () => {
    const { service, deps } = setup({
      projectRequests: [buildProjectRequest({ id: "request-1", uid: "ada" })],
    });

    await service.createForProjectRequest({
      projectRequestId: "request-1",
      items,
    });

    expect(deps.paymentRequests.create).toHaveBeenCalledWith(
      expect.objectContaining({ uid: "ada", projectRequestId: "request-1" }),
    );
  });

  it("never bills work items, which only the client's page checks", async () => {
    const { service, deps } = setup({
      projectRequests: [buildProjectRequest({ id: "request-1", uid: "ada" })],
    });
    const form = {
      projectRequestId: "request-1",
      items,
      workItemIds: ["wi_1"],
    };

    await service.createForProjectRequest(form);

    expect(deps.paymentRequests.create.mock.calls[0]?.[0]).not.toHaveProperty(
      "workItemIds",
    );
  });

  it("refuses a guest's request, which has no portal to pay from", async () => {
    const { service } = setup({
      projectRequests: [buildProjectRequest({ id: "request-1", uid: null })],
    });

    await expect(
      service.createForProjectRequest({ projectRequestId: "request-1", items }),
    ).rejects.toThrow(ProjectRequestWithoutAccountError);
  });

  it("refuses an unknown request", async () => {
    const { service } = setup();

    await expect(
      service.createForProjectRequest({ projectRequestId: "missing", items }),
    ).rejects.toThrow(ProjectRequestNotFoundError);
  });
});

describe("cancel", () => {
  it("withdraws an open request", async () => {
    const { service, store } = setup({ paymentRequests: [aPaymentRequest()] });

    await service.cancel("pr_1");

    expect(store.get("pr_1")).toMatchObject({
      status: "canceled",
      canceledAt: now,
    });
  });

  it("refuses a request the client has already paid", async () => {
    const { service, store } = setup({
      paymentRequests: [aPaymentRequest({ status: "paid" })],
    });

    await expect(service.cancel("pr_1")).rejects.toThrow(
      PaymentRequestClosedError,
    );
    expect(store.get("pr_1")?.status).toBe("paid");
  });

  it("refuses an unknown request", async () => {
    const { service } = setup();

    await expect(service.cancel("missing")).rejects.toThrow(
      PaymentRequestNotFoundError,
    );
  });
});

describe("createForClient with a history", () => {
  const today = new Date("2026-11-01T00:00:00.000Z");
  const lastSpring = new Date("2026-03-14T00:00:00.000Z");

  it("dates an open request on a past day", async () => {
    const { service, store, deps } = setup();

    await service.createForClient({
      uid: "ada",
      items,
      history: { date: lastSpring, status: "open", currency: "usd" },
    });

    expect(store.get("pr_new")).toMatchObject({
      status: "open",
      source: "stripe",
      createdAt: lastSpring,
    });
    expect(deps.manualPayments.syncRequestPayment).not.toHaveBeenCalled();
  });

  it("stamps a request dated today with the current time", async () => {
    const { service, store } = setup();

    await service.createForClient({
      uid: "ada",
      items,
      history: { date: today, status: "open", currency: "usd" },
    });

    expect(store.get("pr_new")?.createdAt).toEqual(now);
  });

  it("records a request paid outside Stripe with its money", async () => {
    const { service, store, deps, stripe } = setup();

    await service.createForClient({
      uid: "ada",
      items,
      history: { date: lastSpring, status: "paid", currency: "eur" },
    });

    const created = store.get("pr_new");
    expect(created).toMatchObject({
      status: "paid",
      source: "manual",
      currency: "eur",
      createdAt: lastSpring,
      paidAt: lastSpring,
      paidAmount: 200000,
    });
    expect(deps.manualPayments.syncRequestPayment).toHaveBeenCalledWith(
      "pr_new",
    );
    // Nothing in Stripe: no Checkout is ever made for it.
    expect(stripe.listPortalRequestCheckouts).not.toHaveBeenCalled();
  });

  it("records a project's paid request on that project", async () => {
    const { service, store } = setup({
      projectRequests: [buildProjectRequest({ id: "req_1", uid: "ada" })],
    });

    await service.createForProjectRequest({
      projectRequestId: "req_1",
      items,
      history: { date: lastSpring, status: "paid", currency: "usd" },
    });

    expect(store.get("pr_new")).toMatchObject({
      projectRequestId: "req_1",
      status: "paid",
      source: "manual",
    });
  });
});

describe("update", () => {
  const lastSpring = new Date("2026-03-14T00:00:00.000Z");
  const customer: User = { ...client, stripeCustomerId: "cus_ada" };
  const project = buildProjectRequest({ id: "req_1", uid: "ada" });
  const foreignProject = buildProjectRequest({ id: "req_2", uid: "grace" });
  const openRequest = aPaymentRequest({ uid: "ada", note: "Old note" });
  const newItems = [{ description: "Logo", amount: 50000 }];

  const edit = {
    note: "New note",
    projectRequestId: "req_1",
  };

  it("changes the note and project link of any request", async () => {
    const stripePaid = aPaymentRequest({
      status: "paid",
      checkoutSessionId: "cs_1",
    });
    const { service, store, deps } = setup({
      paymentRequests: [stripePaid],
      projectRequests: [project],
    });

    await service.update("pr_1", edit);

    expect(store.get("pr_1")).toMatchObject({
      ...stripePaid,
      note: "New note",
      projectRequestId: "req_1",
    });
    expect(deps.paymentRequests.updateWithPayments).toHaveBeenCalledWith(
      "pr_1",
      expect.any(Function),
      requestPaymentSync,
    );
  });

  it("moves the request's payments, Stripe's included, to its new project", async () => {
    const stripePaid = aPaymentRequest({
      uid: "ada",
      status: "paid",
      checkoutSessionId: "cs_1",
      projectRequestId: "req_old",
    });
    const stripePayment = aPayment({
      id: "cs_1",
      uid: "ada",
      paymentRequestId: "pr_1",
      projectRequestId: "req_old",
    });
    const { service, paymentStore, deps } = setup({
      paymentRequests: [stripePaid],
      payments: [stripePayment],
      projectRequests: [project],
    });

    await service.update("pr_1", edit);

    expect(deps.paymentRequests.update).not.toHaveBeenCalled();
    expect(paymentStore.get("cs_1")).toEqual({
      ...stripePayment,
      projectRequestId: "req_1",
    });
  });

  it("clears the note and project link", async () => {
    const { service, store } = setup({
      paymentRequests: [{ ...openRequest, projectRequestId: "req_1" }],
    });

    await service.update("pr_1", { note: undefined, projectRequestId: null });

    expect(store.get("pr_1")?.note).toBeUndefined();
    expect(store.get("pr_1")?.projectRequestId).toBeUndefined();
  });

  it("refuses a project of another client", async () => {
    const { service } = setup({
      paymentRequests: [openRequest],
      projectRequests: [foreignProject],
    });

    await expect(
      service.update("pr_1", { ...edit, projectRequestId: "req_2" }),
    ).rejects.toThrow(ProjectOfAnotherClientError);
  });

  it("keeps the charge, status and dates of a Stripe-backed request", async () => {
    const { service } = setup({
      paymentRequests: [aPaymentRequest({ status: "paid" })],
    });

    await expect(
      service.update("pr_1", {
        ...edit,
        projectRequestId: null,
        items: newItems,
      }),
    ).rejects.toThrow(StripeRequestReadOnlyError);
  });

  it("changes the services and date of an open request no Checkout holds", async () => {
    const { service, store, stripe } = setup({
      users: [customer],
      paymentRequests: [openRequest],
    });

    await service.update("pr_1", {
      note: "Old note",
      projectRequestId: null,
      items: newItems,
      history: { date: lastSpring, status: "open", currency: "usd" },
    });

    expect(store.get("pr_1")).toMatchObject({
      items: newItems,
      amount: 50000,
      createdAt: lastSpring,
      status: "open",
    });
    expect(stripe.listPortalRequestCheckouts).toHaveBeenCalledWith(
      "cus_ada",
      "paymentRequestId",
      "pr_1",
    );
  });

  it.each(["open", "complete"] as const)(
    "refuses to change the charge while a Checkout is %s",
    async (status) => {
      const { service, store } = setup({
        users: [customer],
        paymentRequests: [openRequest],
        checkouts: [{ id: "cs_1", status }],
      });

      await expect(
        service.update("pr_1", {
          note: undefined,
          projectRequestId: null,
          items: newItems,
        }),
      ).rejects.toThrow(RequestCheckoutStartedError);
      expect(store.get("pr_1")).toEqual(openRequest);
    },
  );

  it("refuses to change the charge when Stripe can't say", async () => {
    const { service, stripe } = setup({
      users: [customer],
      paymentRequests: [openRequest],
    });
    stripe.listPortalRequestCheckouts.mockRejectedValue(new Error("down"));

    await expect(
      service.update("pr_1", {
        note: undefined,
        projectRequestId: null,
        items: newItems,
      }),
    ).rejects.toThrow(RequestCheckoutUnknownError);
  });

  it("ignores expired Checkouts and skips Stripe for date-only changes", async () => {
    const { service, stripe } = setup({
      users: [customer],
      paymentRequests: [openRequest],
      checkouts: [{ id: "cs_old", status: "expired" }],
    });

    await service.update("pr_1", {
      note: undefined,
      projectRequestId: null,
      history: { date: lastSpring, status: "open", currency: "usd" },
    });
    expect(stripe.listPortalRequestCheckouts).not.toHaveBeenCalled();

    await expect(
      service.update("pr_1", {
        note: undefined,
        projectRequestId: null,
        items: newItems,
      }),
    ).resolves.toMatchObject({ amount: 50000 });
  });

  it("marks an open request paid outside Stripe and records its money", async () => {
    const { service, store, paymentStore } = setup({
      paymentRequests: [openRequest],
    });

    await service.update("pr_1", {
      note: undefined,
      projectRequestId: null,
      history: { date: lastSpring, status: "paid", currency: "usd" },
    });

    const updated = store.get("pr_1");
    expect(updated).toMatchObject({
      status: "paid",
      source: "manual",
      paidAt: lastSpring,
      paidAmount: 200000,
    });
    expect(paymentStore.get("request-pr_1")).toMatchObject({
      paymentRequestId: "pr_1",
      amount: 200000,
      createdAt: lastSpring,
      source: "manual",
    });
  });

  it("reopens a manual request for the client to pay", async () => {
    const manual = aPaymentRequest({
      status: "paid",
      source: "manual",
      currency: "eur",
      paidAt: lastSpring,
      paidAmount: 200000,
    });
    const recorded = aPayment({
      id: "request-pr_1",
      paymentRequestId: "pr_1",
      source: "manual",
    });
    const { service, store, paymentStore } = setup({
      paymentRequests: [manual],
      payments: [recorded],
    });

    await service.update("pr_1", {
      note: undefined,
      projectRequestId: null,
      history: { date: lastSpring, status: "open", currency: "usd" },
    });

    expect(paymentStore.has("request-pr_1")).toBe(false);

    const updated = store.get("pr_1");
    expect(updated).toMatchObject({
      status: "open",
      source: "stripe",
      currency: "usd",
    });
    expect(updated?.paidAt).toBeUndefined();
    expect(updated?.paidAmount).toBeUndefined();
  });

  it("keeps a recorded payment's money in step when only its services change", async () => {
    const manual = aPaymentRequest({
      status: "paid",
      source: "manual",
      paidAt: lastSpring,
      paidAmount: 200000,
    });
    const { service, store, paymentStore } = setup({
      paymentRequests: [manual],
    });

    await service.update("pr_1", {
      note: undefined,
      projectRequestId: null,
      items: newItems,
    });

    const updated = store.get("pr_1");
    expect(updated).toMatchObject({
      status: "paid",
      source: "manual",
      amount: 50000,
      paidAmount: 50000,
      paidAt: lastSpring,
    });
    expect(paymentStore.get("request-pr_1")).toMatchObject({
      amount: 50000,
      description: "Logo",
    });
  });

  it("reports a request that no longer exists", async () => {
    const { service } = setup();

    await expect(service.update("pr_gone", edit)).rejects.toThrow(
      PaymentRequestNotFoundError,
    );
  });
});
