// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { createClientPortalService } from "@/lib/services/client-portal-service";
import {
  aPayment,
  aProjectRequest,
  aSubscription,
} from "@/tests/support/portal-fixtures";
import type { Payment, ProjectRequest, Subscription } from "@/lib/types/models";

type Stored = {
  requests?: ProjectRequest[];
  payments?: Payment[];
  subscriptions?: Subscription[];
};

const setup = ({
  requests = [],
  payments = [],
  subscriptions = [],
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
    projectRequests,
    payments: {
      listByUid: vi.fn(async (uid: string) =>
        payments.filter((payment) => payment.uid === uid),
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
});
