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
  const subscriptions = { listByUid: vi.fn().mockResolvedValue([plan]) };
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
