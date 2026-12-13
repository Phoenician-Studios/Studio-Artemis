// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { ClientNotFoundError } from "@/lib/services/admin-client-service";
import { createAdminProjectService } from "@/lib/services/admin-project-service";
import {
  OpenCheckoutsNotExpiredError,
  ProjectCheckoutCompletedError,
  ProjectHasBillingError,
  ProjectNotWonError,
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
import type { ProjectRequestCheckout } from "@/lib/stripe/stripe-gateway";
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

// What the project stores as is; the picked date becomes its createdAt.
const projectFields = {
  services: ["web-app"],
  budget: "5k-10k",
  timeline: "3-6-months",
  company: "Analytical Engines",
  website: "https://engines.example.com",
  problem: "A booking portal for the workshop.",
  status: "won",
  deliveryStatus: "in_progress",
} satisfies Omit<AdminProjectInput, "date">;

const project: AdminProjectInput = {
  ...projectFields,
  date: new Date("2026-12-13T00:00:00.000Z"),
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
    listProjectRequestCheckouts: vi.fn(
      async (): Promise<ProjectRequestCheckout[]> => [],
    ),
    expireCheckout: vi.fn(async (): Promise<void> => undefined),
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
      ...projectFields,
      uid: "ada-uid",
      name: "Ada Lovelace",
      email: "ada@example.com",
      createdAt: now,
    });
  });

  it("dates a back-filled project on the day the admin picked", async () => {
    const { service, projectRequests } = setup();
    const startedOn = new Date("2024-03-05T00:00:00.000Z");

    await service.addProjectForClient("ada-uid", {
      ...project,
      date: startedOn,
    });

    expect(projectRequests.create).toHaveBeenCalledWith(
      expect.objectContaining({ createdAt: startedOn }),
    );
  });

  // East of UTC the admin's today can be tomorrow in UTC; it still means now.
  it("dates a project picked for today or later at the current time", async () => {
    const { service, projectRequests } = setup();

    await service.addProjectForClient("ada-uid", {
      ...project,
      date: new Date("2026-12-14T00:00:00.000Z"),
    });

    expect(projectRequests.create).toHaveBeenCalledWith(
      expect.objectContaining({ createdAt: now }),
    );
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
  it("saves the admin's fields and keeps the client's name and email", async () => {
    const { service, store } = setup();
    const withoutWebsite = { ...projectFields, website: undefined };

    await service.updateProject("req_1", {
      ...withoutWebsite,
      date: new Date("2026-10-20T00:00:00.000Z"),
    });

    expect(store.get("req_1")).toEqual({
      ...aProjectRequest(),
      ...withoutWebsite,
    });
  });

  it("saves the project's name and clears a removed one", async () => {
    const { service, store } = setup(ada, {
      stored: [aProjectRequest({ title: "Old name" })],
    });

    await service.updateProject("req_1", { ...project, title: "New name" });
    expect(store.get("req_1")?.title).toBe("New name");

    await service.updateProject("req_1", { ...project, title: undefined });
    expect(store.get("req_1")).toHaveProperty("title", undefined);
  });

  it("keeps the stored time when the project's day is unchanged", async () => {
    const createdAt = new Date("2024-03-05T15:42:00.000Z");
    const { service, store } = setup(ada, {
      stored: [aProjectRequest({ createdAt })],
    });

    await service.updateProject("req_1", {
      ...project,
      date: new Date("2024-03-05T00:00:00.000Z"),
    });

    expect(store.get("req_1")?.createdAt).toEqual(createdAt);
  });

  it("moves the project to the day the admin picked", async () => {
    const { service, store } = setup();
    const startedOn = new Date("2023-07-01T00:00:00.000Z");

    await service.updateProject("req_1", { ...project, date: startedOn });

    expect(store.get("req_1")?.createdAt).toEqual(startedOn);
  });

  it("refuses a project that no longer exists", async () => {
    const { service } = setup(ada, { stored: [] });

    await expect(service.updateProject("req_1", project)).rejects.toThrow(
      ProjectRequestNotFoundError,
    );
  });
});

describe("delivery status on save", () => {
  it("keeps it only on a won project", async () => {
    const { service, store, projectRequests } = setup(ada, {
      stored: [aProjectRequest({ status: "won", deliveryStatus: "on_hold" })],
    });

    await service.addProjectForClient("ada-uid", {
      ...project,
      status: "quoted",
    });
    expect(projectRequests.create).toHaveBeenCalledWith(
      expect.objectContaining({ deliveryStatus: undefined }),
    );

    await service.updateProject("req_1", { ...project, status: "lost" });
    expect(store.get("req_1")).toHaveProperty("deliveryStatus", undefined);
  });
});

describe("changeDeliveryStatus", () => {
  it("sets where a won project's work stands", async () => {
    const { service, store } = setup(ada, {
      stored: [aProjectRequest({ status: "won" })],
    });

    await service.changeDeliveryStatus("req_1", "completed");

    expect(store.get("req_1")).toEqual(
      aProjectRequest({ status: "won", deliveryStatus: "completed" }),
    );
  });

  it("refuses a project that isn't won yet", async () => {
    const { service, store } = setup();

    await expect(
      service.changeDeliveryStatus("req_1", "completed"),
    ).rejects.toThrow(ProjectNotWonError);
    expect(store.get("req_1")?.deliveryStatus).toBeUndefined();
  });

  it("refuses a project that no longer exists", async () => {
    const { service } = setup(ada, { stored: [] });

    await expect(
      service.changeDeliveryStatus("req_1", "completed"),
    ).rejects.toThrow(ProjectRequestNotFoundError);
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
    stripe.listProjectRequestCheckouts.mockResolvedValue([
      { id: "cs_plan", status: "open" },
      { id: "cs_lapsed", status: "expired" },
      { id: "cs_payment", status: "open" },
    ]);

    await service.deleteProject("req_1");

    expect(stripe.listProjectRequestCheckouts).toHaveBeenCalledWith(
      "cus_guest",
      "req_1",
    );
    expect(stripe.expireCheckout.mock.calls).toEqual([
      ["cs_plan"],
      ["cs_payment"],
    ]);
    expect(stripe.expireCheckout.mock.invocationCallOrder[1]).toBeLessThan(
      projectRequests.delete.mock.invocationCallOrder[0] ?? 0,
    );
    expect(store.has("req_1")).toBe(false);
  });

  it("looks for a client's Checkouts on their account's customer", async () => {
    const { service, stripe, users, store } = setup({
      ...ada,
      stripeCustomerId: "cus_ada",
    });

    await service.deleteProject("req_1");

    expect(users.findById).toHaveBeenCalledWith("ada");
    expect(stripe.listProjectRequestCheckouts).toHaveBeenCalledWith(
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

    expect(stripe.listProjectRequestCheckouts).not.toHaveBeenCalled();
    expect(store.has("req_1")).toBe(false);
  });

  // Paid while its webhook is still on the way: nothing is stored yet, but
  // the plan or payment will land on this project.
  it("keeps a project with a completed Checkout, expiring nothing", async () => {
    const { service, stripe, projectRequests, store } = setup(ada, {
      stored: [aProjectRequest({ uid: null, stripeCustomerId: "cus_guest" })],
    });
    stripe.listProjectRequestCheckouts.mockResolvedValue([
      { id: "cs_open", status: "open" },
      { id: "cs_paid", status: "complete" },
    ]);

    await expect(service.deleteProject("req_1")).rejects.toThrow(
      ProjectCheckoutCompletedError,
    );
    expect(stripe.expireCheckout).not.toHaveBeenCalled();
    expect(projectRequests.delete).not.toHaveBeenCalled();
    expect(store.has("req_1")).toBe(true);
  });

  it("checks every customer for a completed Checkout before expiring any", async () => {
    const { service, stripe, projectRequests } = setup(
      { ...ada, stripeCustomerId: "cus_ada" },
      {
        stored: [
          aProjectRequest({ uid: "ada", stripeCustomerId: "cus_guest" }),
        ],
      },
    );
    stripe.listProjectRequestCheckouts
      .mockResolvedValueOnce([{ id: "cs_open", status: "open" }])
      .mockResolvedValueOnce([{ id: "cs_paid", status: "complete" }]);

    await expect(service.deleteProject("req_1")).rejects.toThrow(
      ProjectCheckoutCompletedError,
    );
    expect(stripe.listProjectRequestCheckouts).toHaveBeenCalledTimes(2);
    expect(stripe.expireCheckout).not.toHaveBeenCalled();
    expect(projectRequests.delete).not.toHaveBeenCalled();
  });

  it("keeps the project when its Checkouts can't be listed", async () => {
    const { service, stripe, projectRequests, store } = setup({
      ...ada,
      stripeCustomerId: "cus_ada",
    });
    stripe.listProjectRequestCheckouts.mockRejectedValue(new Error("offline"));

    await expect(service.deleteProject("req_1")).rejects.toThrow(
      OpenCheckoutsNotExpiredError,
    );
    expect(projectRequests.delete).not.toHaveBeenCalled();
    expect(store.has("req_1")).toBe(true);
  });

  it("keeps the project when its open Checkouts can't be expired", async () => {
    const { service, stripe, projectRequests, store } = setup({
      ...ada,
      stripeCustomerId: "cus_ada",
    });
    stripe.listProjectRequestCheckouts.mockResolvedValue([
      { id: "cs_open", status: "open" },
    ]);
    stripe.expireCheckout.mockRejectedValue(new Error("offline"));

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
    expect(stripe.listProjectRequestCheckouts).not.toHaveBeenCalled();
  });

  it("refuses a project that no longer exists", async () => {
    const { service, stripe } = setup(ada, { stored: [] });

    await expect(service.deleteProject("req_1")).rejects.toThrow(
      ProjectRequestNotFoundError,
    );
    expect(stripe.listProjectRequestCheckouts).not.toHaveBeenCalled();
  });
});
