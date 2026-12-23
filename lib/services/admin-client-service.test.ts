// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ClientNotFoundError,
  createAdminClientService,
} from "@/lib/services/admin-client-service";
import type {
  Payment,
  PaymentRequest,
  ProjectRequest,
  Subscription,
  SubscriptionRequest,
  User,
  WorkItem,
} from "@/lib/types/models";

import { aSubscription } from "@/tests/support/portal-fixtures";

const ada: User = {
  id: "ada-uid",
  email: "ada@example.com",
  displayName: "Ada Lovelace",
  role: "client",
  stripeCustomerId: "cus_ada",
  createdAt: new Date("2026-11-01T00:00:00.000Z"),
};

const plan = { id: "sub_1" } as const satisfies Pick<Subscription, "id">;
const payment = { id: "in_1" } as const satisfies Pick<Payment, "id">;
const request = { id: "req_1" } as const satisfies Pick<ProjectRequest, "id">;
const paymentRequest = { id: "pr_1" } as const satisfies Pick<
  PaymentRequest,
  "id"
>;

const subscriptionRequest = { id: "sr_1" } as const satisfies Pick<
  SubscriptionRequest,
  "id"
>;

const workItem = { id: "wi_1" } as const satisfies Pick<WorkItem, "id">;

const setup = () => {
  const users = {
    listAll: vi.fn().mockResolvedValue([ada]),
    listAdmins: vi.fn().mockResolvedValue([]),
    findById: vi.fn(async (uid: string) => (uid === ada.id ? ada : undefined)),
  };
  const subscriptions = {
    listByUid: vi.fn().mockResolvedValue([plan]),
    listAll: vi.fn().mockResolvedValue([]),
  };
  const payments = { listByUid: vi.fn().mockResolvedValue([payment]) };
  const projectRequests = { listByUid: vi.fn().mockResolvedValue([request]) };
  const paymentRequests = {
    listByUid: vi.fn().mockResolvedValue([paymentRequest]),
  };
  const subscriptionRequests = {
    listByUid: vi.fn().mockResolvedValue([subscriptionRequest]),
  };
  const workItems = { listByUid: vi.fn().mockResolvedValue([workItem]) };
  const service = createAdminClientService({
    users,
    subscriptions,
    payments,
    projectRequests,
    paymentRequests,
    subscriptionRequests,
    workItems,
    now: () => new Date("2026-12-10T09:00:00.000Z"),
  });
  return {
    service,
    users,
    subscriptions,
    payments,
    projectRequests,
    workItems,
  };
};

let context: ReturnType<typeof setup>;

beforeEach(() => {
  context = setup();
});

describe("listClients", () => {
  it("lists every account", async () => {
    expect(await context.service.listClients()).toEqual([ada]);
  });
});

describe("listAdmins", () => {
  it("lists the accounts with admin access", async () => {
    const owner = { ...ada, id: "owner-uid", role: "admin" as const };
    context.users.listAdmins.mockResolvedValue([owner]);

    expect(await context.service.listAdmins()).toEqual([owner]);
  });
});

describe("listEndingServices", () => {
  it("lists services that stop soon or just did, soonest first", async () => {
    const early = new Date("2026-12-01T00:00:00.000Z");
    const longPast = new Date("2026-11-20T00:00:00.000Z");
    const late = new Date("2026-12-20T00:00:00.000Z");
    const later = aSubscription({
      id: "sub_guest",
      uid: null,
      currentPeriodEnd: late,
      hostingFrom: late,
    });
    const sooner = aSubscription({
      id: "sub_ada",
      uid: ada.id,
      status: "canceled",
      currentPeriodEnd: early,
      cancelAt: early,
    });
    context.subscriptions.listAll.mockResolvedValue([
      later,
      aSubscription({ id: "sub_renews" }),
      aSubscription({
        id: "sub_long_over",
        status: "canceled",
        currentPeriodEnd: longPast,
        cancelAt: longPast,
      }),
      sooner,
    ]);

    expect(await context.service.listEndingServices()).toEqual([
      { plan: sooner, endsOn: early, client: ada },
      { plan: later, endsOn: late, client: undefined },
    ]);
  });
});

describe("listEndingServices after Care Pro became hosting", () => {
  it("still lists the Care Pro that ended, with its task", async () => {
    const movedAt = new Date("2026-12-05T00:00:00.000Z");
    context.subscriptions.listAll.mockResolvedValue([
      aSubscription({
        uid: ada.id,
        plan: "website_hosting",
        monthlyAmount: 900,
        currentPeriodEnd: new Date("2027-01-05T00:00:00.000Z"),
        movedToHostingAt: movedAt,
      }),
    ]);

    const [service] = await context.service.listEndingServices();

    expect(service).toMatchObject({
      endsOn: movedAt,
      client: ada,
      plan: { plan: "care_pro", hostingFrom: movedAt, hostingAmount: 900 },
    });
  });
});

describe("getClientDetail", () => {
  it("returns the client with their plans, payments and requests", async () => {
    expect(await context.service.getClientDetail("ada-uid")).toEqual({
      client: ada,
      plans: [plan],
      payments: [payment],
      paymentRequests: [paymentRequest],
      subscriptionRequests: [subscriptionRequest],
      requests: [request],
      workItems: [workItem],
    });
    expect(context.subscriptions.listByUid).toHaveBeenCalledWith("ada-uid");
    expect(context.workItems.listByUid).toHaveBeenCalledWith("ada-uid");
  });

  it("refuses an unknown client", async () => {
    await expect(context.service.getClientDetail("nobody")).rejects.toThrow(
      ClientNotFoundError,
    );
  });
});
