// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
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
import type {
  PaymentRequest,
  PaymentRequestData,
  ProjectRequest,
  User,
  WorkItem,
} from "@/lib/types/models";
import { buildProjectRequest } from "@/tests/support/billing-fixtures";
import { aPaymentRequest, aWorkItem } from "@/tests/support/portal-fixtures";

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
  workItems = [] as WorkItem[],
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
      listByUid: vi.fn(async (uid: string) =>
        [...store.values()].filter((request) => request.uid === uid),
      ),
    },
    workItems: {
      findByIds: vi.fn(async (ids: readonly string[]) =>
        ids.map((id) => workItems.find((item) => item.id === id)),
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
