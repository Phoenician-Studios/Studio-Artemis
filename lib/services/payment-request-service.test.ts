// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { BillingProfileNotFoundError } from "@/lib/services/billing-service";
import {
  PaymentRequestClosedError,
  PaymentRequestNotFoundError,
  ProjectRequestWithoutAccountError,
} from "@/lib/services/payment-request-errors";
import { createPaymentRequestService } from "@/lib/services/payment-request-service";
import { ProjectRequestNotFoundError } from "@/lib/services/project-request-errors";
import { TaxCollectionOffError } from "@/lib/stripe/errors";
import type {
  PaymentRequest,
  PaymentRequestData,
  ProjectRequest,
  User,
} from "@/lib/types/models";
import { buildProjectRequest } from "@/tests/support/billing-fixtures";
import { aPaymentRequest } from "@/tests/support/portal-fixtures";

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
  { category: "design", description: "Homepage design", amount: 120000 },
  {
    category: "programming",
    description: "Booking integration",
    amount: 80000,
  },
] as const;

const transferItem = {
  category: "software_transfer",
  description: "Source code transfer",
  amount: 50000,
} as const;

const setup = ({
  users = [client],
  projectRequests = [] as ProjectRequest[],
  paymentRequests = [] as PaymentRequest[],
  collectsTax = false,
} = {}) => {
  const store = new Map(
    paymentRequests.map((request) => [request.id, request]),
  );
  const deps = {
    paymentRequests: {
      create: vi.fn(async (data: PaymentRequestData) => {
        const created = { ...data, id: "pr_new" };
        store.set(created.id, created);
        return created;
      }),
      update: vi.fn(
        async (
          id: string,
          change: (stored: PaymentRequest) => PaymentRequest | undefined,
        ) => {
          const stored = store.get(id);
          const changed = stored && change(stored);
          if (changed) store.set(id, changed);
          return changed;
        },
      ),
    },
    users: {
      findById: vi.fn(async (uid: string) =>
        users.find(({ id }) => id === uid),
      ),
    },
    projectRequests: {
      findById: vi.fn(async (id: string) =>
        projectRequests.find((request) => request.id === id),
      ),
    },
    collectsTax,
    now: () => now,
  };
  return { service: createPaymentRequestService(deps), deps, store };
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
    });
  });

  it("leaves the note out when there is none", async () => {
    const { service, deps } = setup();

    await service.createForClient({ uid: "ada", items });

    expect(deps.paymentRequests.create.mock.calls[0]?.[0]).not.toHaveProperty(
      "note",
    );
  });

  it("refuses a taxable transfer while Stripe Tax is off, storing nothing", async () => {
    const { service, deps } = setup();

    await expect(
      service.createForClient({ uid: "ada", items: [...items, transferItem] }),
    ).rejects.toThrow(TaxCollectionOffError);
    expect(deps.paymentRequests.create).not.toHaveBeenCalled();
  });

  it("requests a taxable transfer on its own line once Stripe Tax is on", async () => {
    const { service, deps } = setup({ collectsTax: true });

    await service.createForClient({
      uid: "ada",
      items: [...items, transferItem],
    });

    expect(deps.paymentRequests.create).toHaveBeenCalledWith(
      expect.objectContaining({
        items: [...items, transferItem],
        amount: 250000,
      }),
    );
  });

  it("refuses a client whose account no longer exists", async () => {
    const { service } = setup({ users: [] });

    await expect(
      service.createForClient({ uid: "ada", items }),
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
      items,
    });

    expect(deps.paymentRequests.create).toHaveBeenCalledWith(
      expect.objectContaining({ uid: "ada", projectRequestId: "request-1" }),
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
