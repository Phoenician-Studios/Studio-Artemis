// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { ClientNotFoundError } from "@/lib/services/admin-client-service";
import { createAdminProjectService } from "@/lib/services/admin-project-service";
import {
  OpenCheckoutsNotExpiredError,
  ProjectHasBillingError,
  ProjectRequestNotFoundError,
} from "@/lib/services/project-request-errors";
import type {
  AdminProjectInput,
  Payment,
  PaymentRequest,
  ProjectRequest,
  Subscription,
  SubscriptionRequest,
  User,
} from "@/lib/types/models";
import { projectRequestSchema } from "@/lib/validation/project-request";
import {
  aPayment,
  aPaymentRequest,
  aProjectRequest,
  aSubscription,
  aSubscriptionRequest,
} from "@/tests/support/portal-fixtures";

const ada: User = {
  id: "ada-uid",
  email: "ada@example.com",
  displayName: "Ada Lovelace",
  role: "client",
  stripeCustomerId: null,
  createdAt: new Date("2026-11-01T00:00:00.000Z"),
};

const project: AdminProjectInput = {
  services: ["web-app"],
  budget: "5k-10k",
  timeline: "3-6-months",
  company: "Analytical Engines",
  website: "https://engines.example.com",
  problem: "A booking portal for the workshop.",
  status: "won",
};

const now = new Date("2026-12-13T10:00:00.000Z");

type ProjectBilling = {
  payments?: Payment[];
  paymentRequests?: PaymentRequest[];
  subscriptionRequests?: SubscriptionRequest[];
  plans?: Subscription[];
};

const setup = (
  client: User | null = ada,
  {
    stored = [aProjectRequest()],
    billing = {},
  }: { stored?: ProjectRequest[]; billing?: ProjectBilling } = {},
) => {
  const store = new Map(stored.map((request) => [request.id, request]));
  const users = { findById: vi.fn().mockResolvedValue(client ?? undefined) };
  const projectRequests = {
    create: vi.fn().mockResolvedValue({ id: "req_new" }),
    update: vi.fn(
      async (
        id: string,
        change: (request: ProjectRequest) => ProjectRequest | undefined,
      ) => {
        const request = store.get(id);
        const changed = request && change(request);
        if (changed) store.set(id, changed);
        return changed;
      },
    ),
    findById: vi.fn(async (id: string) => store.get(id)),
    delete: vi.fn(async (id: string) => store.delete(id)),
  };
  const stripe = {
    expireOpenRequestCheckouts: vi.fn(async (): Promise<void> => undefined),
  };
  const listOf = <Item>(items: Item[] = []) =>
    vi.fn(async (): Promise<Item[]> => items);
  const service = createAdminProjectService({
    users,
    projectRequests,
    payments: { listByProjectRequestId: listOf(billing.payments) },
    paymentRequests: {
      listByProjectRequestId: listOf(billing.paymentRequests),
    },
    subscriptionRequests: {
      listByProjectRequestId: listOf(billing.subscriptionRequests),
    },
    subscriptions: { listByProjectRequestId: listOf(billing.plans) },
    stripe,
    now: () => now,
  });
  return { service, users, projectRequests, stripe, store };
};

describe("addProjectForClient", () => {
  it("stores the project on the client's account, under their name and email", async () => {
    const { service, users, projectRequests } = setup();

    await expect(
      service.addProjectForClient("ada-uid", project),
    ).resolves.toEqual({ id: "req_new" });

    expect(users.findById).toHaveBeenCalledWith("ada-uid");
    expect(projectRequests.create).toHaveBeenCalledWith({
      ...project,
      uid: "ada-uid",
      name: "Ada Lovelace",
      email: "ada@example.com",
      createdAt: now,
    });
  });

  it("names the project after the email when the account has no name", async () => {
    const { service, projectRequests } = setup({ ...ada, displayName: null });

    await service.addProjectForClient("ada-uid", project);

    expect(projectRequests.create).toHaveBeenCalledWith(
      expect.objectContaining({ name: "ada@example.com" }),
    );
  });

  // Account names and emails may be longer than a request's name allows.
  it.each([
    ["name", { ...ada, displayName: "A".repeat(200) }],
    [
      "email",
      { ...ada, displayName: null, email: `${"a".repeat(200)}@example.com` },
    ],
  ])(
    "cuts a long account %s to a name the request accepts",
    async (_, client) => {
      const { service, projectRequests } = setup(client);

      await service.addProjectForClient("ada-uid", project);

      const [stored] = projectRequests.create.mock.calls[0];
      expect(stored.name).toHaveLength(120);
      expect(
        projectRequestSchema.safeParse({
          ...stored,
          uid: "ada-uid",
          status: "won",
        }).success,
      ).toBe(true);
    },
  );

  it("refuses a client whose account doesn't exist", async () => {
    const { service, projectRequests } = setup(null);

    await expect(
      service.addProjectForClient("gone-uid", project),
    ).rejects.toThrow(ClientNotFoundError);
    expect(projectRequests.create).not.toHaveBeenCalled();
  });

  // The dependency types admit no rate limiter, honeypot or mailer, unlike
  // the public wizard's; the service only writes the one request.
  it("writes exactly one request", async () => {
    const { service, projectRequests } = setup();

    await service.addProjectForClient("ada-uid", project);

    expect(projectRequests.create).toHaveBeenCalledTimes(1);
  });
});

describe("updateProject", () => {
  it("saves the admin's fields and keeps the client's name, email and dates", async () => {
    const { service, store } = setup();
    const withoutWebsite = { ...project, website: undefined };

    await service.updateProject("req_1", withoutWebsite);

    expect(store.get("req_1")).toEqual({
      ...aProjectRequest(),
      ...withoutWebsite,
    });
  });

  it("refuses a project that no longer exists", async () => {
    const { service } = setup(ada, { stored: [] });

    await expect(service.updateProject("req_1", project)).rejects.toThrow(
      ProjectRequestNotFoundError,
    );
  });
});

describe("deleteProject", () => {
  it("deletes a project nothing is billed on", async () => {
    const { service, store } = setup(ada, {
      billing: {
        paymentRequests: [aPaymentRequest({ status: "canceled" })],
        subscriptionRequests: [aSubscriptionRequest({ status: "canceled" })],
      },
    });

    await service.deleteProject("req_1");

    expect(store.has("req_1")).toBe(false);
  });

  // A hosted plan link stores nothing until its webhook, so one paid after
  // the delete would start a plan on a project that no longer exists.
  it("expires a guest's open Checkouts for the project before deleting it", async () => {
    const guestRequest = aProjectRequest({
      uid: null,
      stripeCustomerId: "cus_guest",
    });
    const { service, stripe, projectRequests, store } = setup(ada, {
      stored: [guestRequest],
    });

    await service.deleteProject("req_1");

    expect(stripe.expireOpenRequestCheckouts).toHaveBeenCalledWith(
      "cus_guest",
      "req_1",
    );
    expect(
      stripe.expireOpenRequestCheckouts.mock.invocationCallOrder[0],
    ).toBeLessThan(projectRequests.delete.mock.invocationCallOrder[0] ?? 0);
    expect(store.has("req_1")).toBe(false);
  });

  it("looks for a client's open Checkouts on their account's customer", async () => {
    const { service, stripe, users, store } = setup({
      ...ada,
      stripeCustomerId: "cus_ada",
    });

    await service.deleteProject("req_1");

    expect(users.findById).toHaveBeenCalledWith("ada");
    expect(stripe.expireOpenRequestCheckouts).toHaveBeenCalledWith(
      "cus_ada",
      "req_1",
    );
    expect(store.has("req_1")).toBe(false);
  });

  it("deletes without asking Stripe when the project was never billed on a customer", async () => {
    const { service, stripe, store } = setup(ada, {
      stored: [aProjectRequest({ uid: null })],
    });

    await service.deleteProject("req_1");

    expect(stripe.expireOpenRequestCheckouts).not.toHaveBeenCalled();
    expect(store.has("req_1")).toBe(false);
  });

  it("keeps the project when its open Checkouts can't be expired", async () => {
    const { service, stripe, projectRequests, store } = setup({
      ...ada,
      stripeCustomerId: "cus_ada",
    });
    stripe.expireOpenRequestCheckouts.mockRejectedValue(new Error("offline"));

    await expect(service.deleteProject("req_1")).rejects.toThrow(
      OpenCheckoutsNotExpiredError,
    );
    expect(projectRequests.delete).not.toHaveBeenCalled();
    expect(store.has("req_1")).toBe(true);
  });

  it.each<[string, ProjectBilling]>([
    ["an open payment request", { paymentRequests: [aPaymentRequest()] }],
    [
      "a paid payment request",
      { paymentRequests: [aPaymentRequest({ status: "paid" })] },
    ],
    [
      "an open plan request",
      { subscriptionRequests: [aSubscriptionRequest()] },
    ],
    ["a payment", { payments: [aPayment()] }],
    ["a monthly plan", { plans: [aSubscription()] }],
  ])("keeps a project with %s", async (_, billing) => {
    const { service, store, projectRequests } = setup(ada, { billing });

    await expect(service.deleteProject("req_1")).rejects.toThrow(
      ProjectHasBillingError,
    );
    expect(projectRequests.delete).not.toHaveBeenCalled();
    expect(store.has("req_1")).toBe(true);
  });

  it("leaves Checkouts open on a project it won't delete", async () => {
    const { service, stripe } = setup(
      { ...ada, stripeCustomerId: "cus_ada" },
      { billing: { payments: [aPayment()] } },
    );

    await expect(service.deleteProject("req_1")).rejects.toThrow(
      ProjectHasBillingError,
    );
    expect(stripe.expireOpenRequestCheckouts).not.toHaveBeenCalled();
  });

  it("refuses a project that no longer exists", async () => {
    const { service, stripe } = setup(ada, { stored: [] });

    await expect(service.deleteProject("req_1")).rejects.toThrow(
      ProjectRequestNotFoundError,
    );
    expect(stripe.expireOpenRequestCheckouts).not.toHaveBeenCalled();
  });
});
