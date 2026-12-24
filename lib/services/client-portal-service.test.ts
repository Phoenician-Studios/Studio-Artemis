// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { createClientPortalService } from "@/lib/services/client-portal-service";
import { aSignature, anAgreement } from "@/tests/support/agreement-fixtures";
import {
  aPayment,
  aPaymentRequest,
  aProjectRequest,
  aSubscription,
  aSubscriptionRequest,
} from "@/tests/support/portal-fixtures";
import type {
  Payment,
  PaymentRequest,
  ProjectRequest,
  Subscription,
  SubscriptionRequest,
} from "@/lib/types/models";

type Stored = {
  requests?: ProjectRequest[];
  payments?: Payment[];
  subscriptions?: Subscription[];
  paymentRequests?: PaymentRequest[];
  subscriptionRequests?: SubscriptionRequest[];
};

const setup = ({
  requests = [],
  payments = [],
  subscriptions = [],
  paymentRequests = [],
  subscriptionRequests = [],
}: Stored = {}) => {
  const projectRequests = {
    listByUid: vi.fn(async (uid: string) =>
      requests.filter((request) => request.uid === uid),
    ),
    // Like Firestore, which rejects a path with an odd number of segments.
    findById: vi.fn(async (id: string) => {
      if (!/^(?!\.\.?$)(?!__.*__$)[^/]{1,1500}$/.test(id)) {
        throw new Error(`Invalid document id ${id}`);
      }
      return requests.find((request) => request.id === id);
    }),
  };
  return createClientPortalService({
    now: () => new Date("2026-12-02T15:00:00.000Z"),
    projectRequests,
    payments: {
      listByUid: vi.fn(async (uid: string) =>
        payments.filter((payment) => payment.uid === uid),
      ),
      findById: vi.fn(async (id: string) =>
        payments.find((payment) => payment.id === id),
      ),
      listByProjectRequestId: vi.fn(async (id: string) =>
        payments.filter((payment) => payment.projectRequestId === id),
      ),
    },
    paymentRequests: {
      listByUid: vi.fn(async (uid: string) =>
        paymentRequests.filter((request) => request.uid === uid),
      ),
      findById: vi.fn(async (id: string) =>
        paymentRequests.find((request) => request.id === id),
      ),
      listByProjectRequestId: vi.fn(async (id: string) =>
        paymentRequests.filter((request) => request.projectRequestId === id),
      ),
      countDueByUid: vi.fn(
        async (uid: string) =>
          paymentRequests.filter(
            (request) => request.uid === uid && request.status === "open",
          ).length,
      ),
    },
    subscriptionRequests: {
      listByUid: vi.fn(async (uid: string) =>
        subscriptionRequests.filter((request) => request.uid === uid),
      ),
      countDueByUid: vi.fn(
        async (uid: string) =>
          subscriptionRequests.filter(
            (request) =>
              request.uid === uid &&
              ["open", "processing"].includes(request.status),
          ).length,
      ),
    },
    subscriptions: {
      listByUid: vi.fn(async (uid: string) =>
        subscriptions.filter((subscription) => subscription.uid === uid),
      ),
    },
  });
};

describe("findRequest", () => {
  it("returns the client's own request", async () => {
    const request = aProjectRequest({ id: "req_1", uid: "ada" });
    const service = setup({ requests: [request] });

    await expect(service.findRequest("ada", "req_1")).resolves.toEqual(request);
  });

  it("hides a request that belongs to someone else", async () => {
    const service = setup({
      requests: [aProjectRequest({ id: "req_1", uid: "grace" })],
    });

    await expect(service.findRequest("ada", "req_1")).resolves.toBeUndefined();
  });

  it("hides a request sent without an account", async () => {
    const service = setup({
      requests: [aProjectRequest({ id: "req_1", uid: null })],
    });

    await expect(service.findRequest("ada", "req_1")).resolves.toBeUndefined();
  });

  it.each([
    { label: "a path", id: "req_1/payments/x" },
    { label: "a dot segment", id: ".." },
    { label: "a reserved id", id: "__reserved__" },
    { label: "an overlong id", id: "x".repeat(1501) },
  ])(
    "returns nothing for $label, which can't name a document",
    async ({ id }) => {
      await expect(setup().findRequest("ada", id)).resolves.toBeUndefined();
    },
  );

  it("returns nothing for an unknown id", async () => {
    await expect(
      setup().findRequest("ada", "missing"),
    ).resolves.toBeUndefined();
  });
});

describe("listRequests and listPayments", () => {
  it("return only the client's own records", async () => {
    const service = setup({
      requests: [
        aProjectRequest({ id: "mine", uid: "ada" }),
        aProjectRequest({ id: "theirs", uid: "grace" }),
      ],
      payments: [
        aPayment({ id: "pay_mine", uid: "ada" }),
        aPayment({ id: "pay_theirs", uid: "grace" }),
      ],
    });

    expect((await service.listRequests("ada")).map(({ id }) => id)).toEqual([
      "mine",
    ]);
    expect((await service.listPayments("ada")).map(({ id }) => id)).toEqual([
      "pay_mine",
    ]);
  });
});

describe("listActivePlans", () => {
  it("returns every subscription that hasn't ended", async () => {
    const service = setup({
      subscriptions: [
        aSubscription({ id: "sub_old", status: "canceled" }),
        aSubscription({ id: "sub_care", status: "past_due" }),
        aSubscription({ id: "sub_ai", plan: "ai_assistant" }),
      ],
    });

    const plans = await service.listActivePlans("ada");

    expect(plans.map(({ id }) => id)).toEqual(["sub_care", "sub_ai"]);
  });

  it("returns nothing once every subscription has ended", async () => {
    const service = setup({
      subscriptions: [aSubscription({ status: "incomplete_expired" })],
    });

    await expect(service.listActivePlans("ada")).resolves.toEqual([]);
  });
});

describe("getOverview", () => {
  it("summarizes recent requests, recent payments and active plans", async () => {
    const requests = Array.from({ length: 5 }, (_, index) =>
      aProjectRequest({ id: `req_${index}` }),
    );
    const payments = Array.from({ length: 7 }, (_, index) =>
      aPayment({ id: `pay_${index}` }),
    );
    const service = setup({
      requests,
      payments,
      subscriptions: [aSubscription({ id: "sub_live" })],
    });

    const overview = await service.getOverview("ada");

    expect(overview.recentRequests.map(({ id }) => id)).toEqual([
      "req_0",
      "req_1",
      "req_2",
    ]);
    expect(overview.recentPayments).toHaveLength(5);
    expect(overview.activePlans.map(({ id }) => id)).toEqual(["sub_live"]);
  });

  it("lists every project whose agreement can be signed now", async () => {
    const service = setup({
      requests: [
        aProjectRequest({ id: "none" }),
        aProjectRequest({
          id: "needs_price",
          agreement: anAgreement({ needsFinalPrice: true }),
        }),
        aProjectRequest({
          id: "signed",
          agreement: anAgreement({ signature: aSignature() }),
        }),
        aProjectRequest({ id: "ready", agreement: anAgreement() }),
      ],
    });

    const { requestsToSign } = await service.getOverview("ada");

    expect(requestsToSign.map(({ id }) => id)).toEqual(["ready"]);
  });

  it("lists the payment requests still waiting on the client", async () => {
    const service = setup({
      paymentRequests: [
        aPaymentRequest({ id: "pr_open" }),
        aPaymentRequest({ id: "pr_paid", status: "paid" }),
      ],
    });

    const overview = await service.getOverview("ada");

    expect(overview.duePaymentRequests.map(({ id }) => id)).toEqual([
      "pr_open",
    ]);
  });
});

describe("listDueSubscriptionRequests and countDueSubscriptionRequests", () => {
  const service = setup({
    subscriptionRequests: [
      aSubscriptionRequest({ id: "sr_open" }),
      aSubscriptionRequest({ id: "sr_processing", status: "processing" }),
      aSubscriptionRequest({ id: "sr_paid", status: "paid" }),
      aSubscriptionRequest({ id: "sr_canceled", status: "canceled" }),
      aSubscriptionRequest({ id: "sr_theirs", uid: "grace" }),
    ],
  });

  it("lists only the client's plans still waiting to start", async () => {
    const due = await service.listDueSubscriptionRequests("ada");

    expect(due.map(({ id }) => id)).toEqual(["sr_open", "sr_processing"]);
  });

  it("counts them for the nav badge", async () => {
    await expect(service.countDueSubscriptionRequests("ada")).resolves.toBe(2);
  });

  it("shows them on the overview", async () => {
    const overview = await service.getOverview("ada");

    expect(overview.dueSubscriptionRequests.map(({ id }) => id)).toEqual([
      "sr_open",
      "sr_processing",
    ]);
  });
});

describe("listRecordedPlans", () => {
  const service = setup({
    subscriptionRequests: [
      aSubscriptionRequest({
        id: "sr_running",
        status: "paid",
        source: "manual",
      }),
      aSubscriptionRequest({
        id: "sr_ended",
        status: "canceled",
        source: "manual",
      }),
      aSubscriptionRequest({ id: "sr_stripe", status: "paid" }),
      aSubscriptionRequest({
        id: "sr_theirs",
        uid: "grace",
        status: "paid",
        source: "manual",
      }),
    ],
  });

  it("lists the client's running plans the studio recorded", async () => {
    const recorded = await service.listRecordedPlans("ada");

    expect(recorded.map(({ id }) => id)).toEqual(["sr_running"]);
  });

  it("shows them on the overview", async () => {
    const overview = await service.getOverview("ada");

    expect(overview.recordedPlans.map(({ id }) => id)).toEqual(["sr_running"]);
  });
});

describe("listDuePaymentRequests and countDuePaymentRequests", () => {
  const service = setup({
    paymentRequests: [
      aPaymentRequest({ id: "pr_open" }),
      aPaymentRequest({ id: "pr_processing", status: "processing" }),
      aPaymentRequest({ id: "pr_canceled", status: "canceled" }),
      aPaymentRequest({ id: "pr_theirs", uid: "grace" }),
    ],
  });

  it("lists only the client's open requests", async () => {
    const due = await service.listDuePaymentRequests("ada");

    expect(due.map(({ id }) => id)).toEqual(["pr_open"]);
  });

  it("counts them for the nav badge", async () => {
    await expect(service.countDuePaymentRequests("ada")).resolves.toBe(1);
  });
});

describe("listPaymentEntries", () => {
  it("merges requests with payments made outside them, newest first", async () => {
    const service = setup({
      paymentRequests: [
        aPaymentRequest({
          id: "pr_1",
          createdAt: new Date("2026-10-25T00:00:00Z"),
        }),
      ],
      payments: [
        aPayment({ id: "cs_old", createdAt: new Date("2026-10-01T00:00:00Z") }),
        aPayment({ id: "in_new", createdAt: new Date("2026-11-01T00:00:00Z") }),
        // The request already shows this one.
        aPayment({ id: "cs_request", paymentRequestId: "pr_1" }),
      ],
    });

    const entries = await service.listPaymentEntries("ada");

    expect(
      entries.map((entry) =>
        entry.kind === "request" ? entry.request.id : entry.payment.id,
      ),
    ).toEqual(["in_new", "pr_1", "cs_old"]);
  });
});

describe("findPaymentEntry", () => {
  const service = setup({
    paymentRequests: [
      aPaymentRequest({ id: "pr_1" }),
      aPaymentRequest({ id: "pr_theirs", uid: "grace" }),
    ],
    payments: [
      aPayment({ id: "cs_1" }),
      aPayment({ id: "cs_theirs", uid: "grace" }),
    ],
  });

  it("finds the client's payment request", async () => {
    await expect(service.findPaymentEntry("ada", "pr_1")).resolves.toEqual({
      kind: "request",
      request: aPaymentRequest({ id: "pr_1" }),
    });
  });

  it("finds a payment the client made outside a request", async () => {
    await expect(service.findPaymentEntry("ada", "cs_1")).resolves.toEqual({
      kind: "payment",
      payment: aPayment({ id: "cs_1" }),
    });
  });

  it("hides other clients' requests and payments", async () => {
    await expect(
      service.findPaymentEntry("ada", "pr_theirs"),
    ).resolves.toBeUndefined();
    await expect(
      service.findPaymentEntry("ada", "cs_theirs"),
    ).resolves.toBeUndefined();
  });

  it("treats an id that isn't a document id as not found", async () => {
    await expect(
      service.findPaymentEntry("ada", "a/b"),
    ).resolves.toBeUndefined();
  });
});

describe("findProject", () => {
  const service = setup({
    requests: [
      aProjectRequest({ id: "req_1" }),
      aProjectRequest({ id: "req_other" }),
      aProjectRequest({ id: "req_theirs", uid: "grace" }),
    ],
    paymentRequests: [
      aPaymentRequest({ id: "pr_1", projectRequestId: "req_1" }),
      aPaymentRequest({ id: "pr_other", projectRequestId: "req_other" }),
    ],
    payments: [
      aPayment({ id: "cs_deposit", projectRequestId: "req_1" }),
      // Shown by its request, but still counts toward what was paid.
      aPayment({
        id: "cs_request",
        projectRequestId: "req_1",
        paymentRequestId: "pr_1",
      }),
      aPayment({ id: "cs_unfiled" }),
      aPayment({ id: "cs_other", projectRequestId: "req_other" }),
      // Another client's payment filed under this project never shows.
      aPayment({ id: "cs_theirs", uid: "grace", projectRequestId: "req_1" }),
    ],
  });

  it("returns the client's project with only its own payments", async () => {
    const project = await service.findProject("ada", "req_1");

    expect(project?.request.id).toBe("req_1");
    expect(project?.payments.map(({ id }) => id)).toEqual([
      "cs_deposit",
      "cs_request",
    ]);
    expect(
      project?.paymentEntries.map((entry) =>
        entry.kind === "request" ? entry.request.id : entry.payment.id,
      ),
    ).toEqual(["pr_1", "cs_deposit"]);
  });

  it("hides another client's project", async () => {
    await expect(
      service.findProject("ada", "req_theirs"),
    ).resolves.toBeUndefined();
  });

  it("treats an id that isn't a document id as not found", async () => {
    await expect(service.findProject("ada", "a/b")).resolves.toBeUndefined();
  });
});
