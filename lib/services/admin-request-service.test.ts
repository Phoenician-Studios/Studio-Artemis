// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createAdminRequestService } from "@/lib/services/admin-request-service";
import { ProjectRequestNotFoundError } from "@/lib/services/project-request-errors";
import type { Payment, ProjectRequest, Subscription } from "@/lib/types/models";
import {
  aPaymentRequest,
  aSubscriptionRequest,
} from "@/tests/support/portal-fixtures";

const request = (overrides: Partial<ProjectRequest> = {}): ProjectRequest => ({
  id: "request-1",
  uid: null,
  name: "Grace Hopper",
  email: "grace@example.com",
  company: "Navy",
  problem: "We need a new booking site.",
  services: ["web-app"],
  budget: "10k-25k",
  timeline: "1-3-months",
  status: "new",
  createdAt: new Date("2026-10-01T00:00:00.000Z"),
  ...overrides,
});

const deposit: Payment = {
  id: "cs_1",
  uid: null,
  projectRequestId: "request-1",
  checkoutSessionId: "cs_1",
  invoiceId: null,
  paymentIntentId: null,
  amount: 237500,
  currency: "usd",
  description: "Project deposit (50%)",
  status: "pending",
  createdAt: new Date("2026-10-02T00:00:00.000Z"),
  source: "stripe",
};

const customPlan: Subscription = {
  id: "sub_1",
  uid: null,
  projectRequestId: "request-1",
  stripeSubscriptionId: "sub_1",
  plan: "custom",
  name: "Website care",
  status: "active",
  monthlyAmount: 8000,
  currentPeriodEnd: new Date("2026-12-01T00:00:00.000Z"),
  lastEventAt: new Date("2026-11-01T00:00:00.000Z"),
};

const itemisedRequest = aPaymentRequest({ projectRequestId: "request-1" });
const planRequest = aSubscriptionRequest({ projectRequestId: "request-1" });

const setup = (stored: ProjectRequest[] = [request()]) => {
  const projectRequests = {
    listAll: vi.fn().mockResolvedValue(stored),
    listByStatus: vi.fn().mockResolvedValue(stored.slice(0, 1)),
    findById: vi.fn(async (id: string) => stored.find((r) => r.id === id)),
    updateStatus: vi.fn().mockResolvedValue(undefined),
    listByUid: vi.fn(async (uid: string) =>
      stored.filter((project) => project.uid === uid),
    ),
  };
  const payments = {
    listByProjectRequestId: vi.fn().mockResolvedValue([deposit]),
  };
  const subscriptions = {
    listByProjectRequestId: vi.fn().mockResolvedValue([customPlan]),
  };
  const paymentRequests = {
    listByProjectRequestId: vi.fn().mockResolvedValue([itemisedRequest]),
  };
  const subscriptionRequests = {
    listByProjectRequestId: vi.fn().mockResolvedValue([planRequest]),
  };
  const service = createAdminRequestService({
    projectRequests,
    payments,
    subscriptions,
    paymentRequests,
    subscriptionRequests,
  });
  return { service, projectRequests, payments, subscriptions };
};

let context: ReturnType<typeof setup>;

beforeEach(() => {
  context = setup();
});

describe("listRequests", () => {
  it("lists every request when no status is picked", async () => {
    const all = [request(), request({ id: "request-2", status: "won" })];
    context = setup(all);

    expect(await context.service.listRequests()).toEqual(all);
    expect(context.projectRequests.listByStatus).not.toHaveBeenCalled();
  });

  it("asks the repository for one status only", async () => {
    await context.service.listRequests("quoted");

    expect(context.projectRequests.listByStatus).toHaveBeenCalledWith("quoted");
    expect(context.projectRequests.listAll).not.toHaveBeenCalled();
  });
});

describe("getRequestDetail", () => {
  it("returns the request with its payments and monthly plans", async () => {
    expect(await context.service.getRequestDetail("request-1")).toEqual({
      request: request(),
      payments: [deposit],
      paymentRequests: [itemisedRequest],
      subscriptionRequests: [planRequest],
      plans: [customPlan],
      clientProjects: [request()],
    });
    expect(context.payments.listByProjectRequestId).toHaveBeenCalledWith(
      "request-1",
    );
  });

  it("lists the client's projects its requests may move between", async () => {
    const own = request({ uid: "ada" });
    const other = request({ id: "request-2", uid: "ada" });
    const foreign = request({ id: "request-3", uid: "grace" });
    context = setup([own, other, foreign]);

    expect(
      (await context.service.getRequestDetail("request-1")).clientProjects,
    ).toEqual([own, other]);
  });

  it("throws for an unknown request", async () => {
    await expect(context.service.getRequestDetail("missing")).rejects.toThrow(
      ProjectRequestNotFoundError,
    );
  });
});

describe("changeStatus", () => {
  it("moves the request to the new status", async () => {
    await context.service.changeStatus("request-1", "contacted");

    expect(context.projectRequests.updateStatus).toHaveBeenCalledWith(
      "request-1",
      "contacted",
    );
  });

  it("throws for an unknown request instead of creating one", async () => {
    await expect(
      context.service.changeStatus("missing", "won"),
    ).rejects.toThrow(ProjectRequestNotFoundError);
    expect(context.projectRequests.updateStatus).not.toHaveBeenCalled();
  });
});
