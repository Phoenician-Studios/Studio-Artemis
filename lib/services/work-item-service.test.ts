// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { ClientNotFoundError } from "@/lib/services/admin-client-service";
import {
  WorkItemBilledError,
  WorkItemNotFoundError,
} from "@/lib/services/work-item-errors";
import { createWorkItemService } from "@/lib/services/work-item-service";
import type {
  PaymentRequest,
  User,
  WorkItem,
  WorkItemData,
  WorkItemImportRow,
} from "@/lib/types/models";
import { aPaymentRequest } from "@/tests/support/portal-fixtures";

const now = new Date("2026-12-12T12:00:00.000Z");
const earlier = new Date("2026-12-01T00:00:00.000Z");

const client: User = {
  id: "ada",
  email: "ada@example.com",
  displayName: "Ada Lovelace",
  role: "client",
  stripeCustomerId: null,
  createdAt: earlier,
};

const buildItem = (overrides: Partial<WorkItem> = {}): WorkItem => ({
  id: "item-1",
  uid: "ada",
  order: 1,
  priority: "next",
  kind: "content",
  status: "to_do",
  where: "Home",
  change: "Swap the hero photo.",
  source: "portal",
  createdBy: "ada",
  createdAt: earlier,
  updatedAt: earlier,
  ...overrides,
});

const input = {
  where: "Header + footer",
  change: "Add the phone number.",
  kind: "feature",
  priority: "quick_win",
} as const;

const setup = ({
  items = [] as WorkItem[],
  users = [client],
  maxOrder = 0,
  paymentRequests = [] as PaymentRequest[],
} = {}) => {
  const store = new Map(items.map((item) => [item.id, item]));
  let nextId = 1;
  const withNewId = (data: WorkItemData): WorkItem => {
    const created = { ...data, id: `new-${nextId++}` };
    store.set(created.id, created);
    return created;
  };
  const deps = {
    workItems: {
      create: vi.fn(async (data: WorkItemData) => withNewId(data)),
      createMany: vi.fn(async (data: readonly WorkItemData[]) =>
        data.map(withNewId),
      ),
      update: vi.fn(
        async (
          id: string,
          change: (stored: WorkItem) => WorkItem | undefined,
        ) => {
          const stored = store.get(id);
          const changed = stored && change(stored);
          if (changed) store.set(id, changed);
          return changed;
        },
      ),
      delete: vi.fn(async (id: string) => store.delete(id)),
      listByUid: vi.fn(async (uid: string) =>
        [...store.values()].filter((item) => item.uid === uid),
      ),
      listAll: vi.fn(async () => [...store.values()]),
      maxOrderByUid: vi.fn(async () => maxOrder),
      findByIds: vi.fn(async (ids: readonly string[]) =>
        ids.map((id) => store.get(id)),
      ),
    },
    paymentRequests: {
      listByUid: vi.fn(async (uid: string) =>
        paymentRequests.filter((request) => request.uid === uid),
      ),
      listBillingWorkItems: vi.fn(async () =>
        paymentRequests.filter(({ workItemIds }) => workItemIds),
      ),
      listByWorkItemId: vi.fn(async (workItemId: string) =>
        paymentRequests.filter(({ workItemIds = [] }) =>
          workItemIds.includes(workItemId),
        ),
      ),
    },
    users: {
      findById: vi.fn(async (uid: string) =>
        users.find(({ id }) => id === uid),
      ),
      listAll: vi.fn(async () => users),
    },
    now: () => now,
    newImportId: () => "import-1",
  };
  return { service: createWorkItemService(deps), deps, store };
};

describe("addClientWorkItem", () => {
  it("adds a to-do item from the portal at the end of the list", async () => {
    const { service, deps } = setup({ maxOrder: 4 });

    const created = await service.addClientWorkItem("ada", {
      ...input,
      doneWhen: "Number is tappable on phones.",
    });

    expect(created.id).toBe("new-1");
    expect(deps.workItems.maxOrderByUid).toHaveBeenCalledWith("ada");
    expect(deps.workItems.create).toHaveBeenCalledWith({
      uid: "ada",
      order: 5,
      ...input,
      doneWhen: "Number is tappable on phones.",
      status: "to_do",
      source: "portal",
      createdBy: "ada",
      createdAt: now,
      updatedAt: now,
    });
  });

  it("starts an empty list at order one", async () => {
    const { service } = setup();

    expect((await service.addClientWorkItem("ada", input)).order).toBe(1);
  });
});

describe("addAdminWorkItem", () => {
  it("adds an item for the client with the admin's status", async () => {
    const { service, deps } = setup({ maxOrder: 2 });

    await service.addAdminWorkItem("admin-uid", "ada", {
      ...input,
      status: "in_progress",
    });

    expect(deps.workItems.create).toHaveBeenCalledWith({
      uid: "ada",
      order: 3,
      ...input,
      status: "in_progress",
      source: "admin",
      createdBy: "admin-uid",
      createdAt: now,
      updatedAt: now,
    });
  });

  it("back-fills an earlier day, still stamping the real save", async () => {
    const { service, deps } = setup();
    const day = new Date("2025-03-14T00:00:00.000Z");

    await service.addAdminWorkItem("admin-uid", "ada", {
      ...input,
      status: "done",
      createdAt: day,
    });

    expect(deps.workItems.create).toHaveBeenCalledWith(
      expect.objectContaining({ createdAt: day, updatedAt: now }),
    );
  });

  // Items added the same day keep the order they were added in.
  it("keeps the time of adding when the admin leaves the date as today", async () => {
    const { service, deps } = setup();

    await service.addAdminWorkItem("admin-uid", "ada", {
      ...input,
      status: "to_do",
      createdAt: new Date("2026-12-12T00:00:00.000Z"),
    });

    expect(deps.workItems.create).toHaveBeenCalledWith(
      expect.objectContaining({ createdAt: now, updatedAt: now }),
    );
  });

  it("refuses a client whose account doesn't exist", async () => {
    const { service, deps } = setup({ users: [] });

    await expect(
      service.addAdminWorkItem("admin-uid", "ada", {
        ...input,
        status: "to_do",
      }),
    ).rejects.toThrow(ClientNotFoundError);
    expect(deps.workItems.create).not.toHaveBeenCalled();
  });
});

describe("importWorkItems", () => {
  const row = (overrides: Partial<WorkItemImportRow> = {}) => ({
    priority: "next" as const,
    kind: "other" as const,
    status: "done" as const,
    where: "Contact",
    change: "Fix the form's error message.",
    ...overrides,
  });

  it("stores every row under one import id", async () => {
    const { service, deps } = setup();

    const created = await service.importWorkItems({
      createdBy: "ada",
      clientUid: "ada",
      rows: [
        row({ order: 1, doneWhen: "Error reads well." }),
        row({ order: 2 }),
      ],
      byAdmin: false,
    });

    expect(created).toHaveLength(2);
    expect(deps.workItems.createMany).toHaveBeenCalledWith([
      {
        uid: "ada",
        order: 1,
        priority: "next",
        kind: "other",
        status: "to_do",
        where: "Contact",
        change: "Fix the form's error message.",
        doneWhen: "Error reads well.",
        source: "import",
        importId: "import-1",
        createdBy: "ada",
        createdAt: now,
        updatedAt: now,
      },
      expect.objectContaining({ order: 2, importId: "import-1" }),
    ]);
  });

  it("starts a client's imported items as to do", async () => {
    const { service, deps } = setup();

    await service.importWorkItems({
      createdBy: "ada",
      clientUid: "ada",
      rows: [row({ status: "done" }), row({ status: "blocked" })],
      byAdmin: false,
    });

    const statuses = deps.workItems.createMany.mock.calls[0]?.[0].map(
      ({ status }) => status,
    );
    expect(statuses).toEqual(["to_do", "to_do"]);
  });

  it("keeps the sheet's status when an admin imports", async () => {
    const { service, deps } = setup();

    await service.importWorkItems({
      createdBy: "admin-uid",
      clientUid: "ada",
      rows: [row({ status: "done" }), row({ status: "blocked" })],
      byAdmin: true,
    });

    const stored = deps.workItems.createMany.mock.calls[0]?.[0];
    expect(stored?.map(({ status }) => status)).toEqual(["done", "blocked"]);
    expect(stored?.[0]?.createdBy).toBe("admin-uid");
  });

  it("appends rows without an order after the list, in row order", async () => {
    const { service, deps } = setup({ maxOrder: 3 });

    await service.importWorkItems({
      createdBy: "ada",
      clientUid: "ada",
      rows: [row(), row({ order: 2 }), row()],
      byAdmin: false,
    });

    const orders = deps.workItems.createMany.mock.calls[0]?.[0].map(
      ({ order }) => order,
    );
    expect(orders).toEqual([4, 2, 5]);
  });

  it("appends after the sheet's own orders when they run past the list", async () => {
    const { service, deps } = setup({ maxOrder: 3 });

    await service.importWorkItems({
      createdBy: "ada",
      clientUid: "ada",
      rows: [row({ order: 9 }), row()],
      byAdmin: false,
    });

    const orders = deps.workItems.createMany.mock.calls[0]?.[0].map(
      ({ order }) => order,
    );
    expect(orders).toEqual([9, 10]);
  });

  it("writes nothing for an empty sheet", async () => {
    const { service, deps } = setup();

    expect(
      await service.importWorkItems({
        createdBy: "ada",
        clientUid: "ada",
        rows: [],
        byAdmin: false,
      }),
    ).toEqual([]);
    expect(deps.workItems.createMany).not.toHaveBeenCalled();
  });

  it("refuses an admin import for a client whose account doesn't exist", async () => {
    const { service, deps } = setup({ users: [] });

    await expect(
      service.importWorkItems({
        createdBy: "admin-uid",
        clientUid: "ada",
        rows: [row()],
        byAdmin: true,
      }),
    ).rejects.toThrow(ClientNotFoundError);
    expect(deps.workItems.createMany).not.toHaveBeenCalled();
  });
});

describe("listing", () => {
  it("lists one client's items", async () => {
    const own = buildItem();
    const { service } = setup({
      items: [own, buildItem({ id: "item-2", uid: "grace" })],
    });

    expect(await service.listClientWorkItems("ada")).toEqual([own]);
  });

  it("lists every client's items for admins", async () => {
    const items = [buildItem(), buildItem({ id: "item-2", uid: "grace" })];
    const { service } = setup({ items });

    expect(await service.listAllWorkItems()).toEqual(items);
  });
});

describe("listWorkItemsByClient", () => {
  const grace: User = {
    ...client,
    id: "grace",
    email: "grace@example.com",
    displayName: "Grace Hopper",
  };
  const unnamed: User = {
    ...client,
    id: "linus",
    email: "linus@example.com",
    displayName: null,
  };
  const items = [
    buildItem({ id: "ada-2", order: 2, status: "in_progress" }),
    buildItem({ id: "ada-1", order: 1, status: "to_do" }),
    buildItem({ id: "ada-done", order: 3, status: "done" }),
    buildItem({ id: "grace-1", uid: "grace", status: "blocked" }),
    buildItem({ id: "grace-dropped", uid: "grace", status: "wont_do" }),
    buildItem({ id: "linus-1", uid: "linus", status: "in_review" }),
  ];
  const ids = (groups: { items: WorkItem[] }[]) =>
    groups.map((group) => group.items.map(({ id }) => id));

  it("groups open items by client, named and in list order", async () => {
    const { service } = setup({ items, users: [client, grace, unnamed] });

    const { clients, groups } = await service.listWorkItemsByClient({
      status: "open",
    });

    expect(clients).toEqual([
      { uid: "ada", name: "Ada Lovelace" },
      { uid: "grace", name: "Grace Hopper" },
      { uid: "linus", name: "linus@example.com" },
    ]);
    expect(groups.map(({ name }) => name)).toEqual([
      "Ada Lovelace",
      "Grace Hopper",
      "linus@example.com",
    ]);
    expect(ids(groups)).toEqual([["ada-1", "ada-2"], ["grace-1"], ["linus-1"]]);
  });

  it("shows every status, or one", async () => {
    const { service } = setup({ items, users: [client, grace, unnamed] });

    const all = await service.listWorkItemsByClient({ status: "all" });
    expect(ids(all.groups)).toEqual([
      ["ada-1", "ada-2", "ada-done"],
      ["grace-1", "grace-dropped"],
      ["linus-1"],
    ]);

    const done = await service.listWorkItemsByClient({ status: "done" });
    expect(ids(done.groups)).toEqual([["ada-done"]]);
    // The client filter still offers everyone with items.
    expect(done.clients).toHaveLength(3);
  });

  it("narrows to one client", async () => {
    const { service } = setup({ items, users: [client, grace, unnamed] });

    const { groups } = await service.listWorkItemsByClient({
      client: "grace",
      status: "all",
    });

    expect(groups.map(({ uid }) => uid)).toEqual(["grace"]);
  });

  it("keeps items whose account is gone, under their uid", async () => {
    const { service } = setup({ items: [buildItem({ uid: "gone" })] });

    const { groups } = await service.listWorkItemsByClient({ status: "all" });

    expect(groups).toEqual([
      expect.objectContaining({ uid: "gone", name: "gone" }),
    ]);
  });
});

describe("listWorkItemsByClient billing", () => {
  it("says which items every client was billed for", async () => {
    const { service } = setup({
      items: [buildItem({ id: "ada-1" })],
      paymentRequests: [
        aPaymentRequest({ id: "pr_1", status: "paid", workItemIds: ["ada-1"] }),
      ],
    });

    const { billingStates } = await service.listWorkItemsByClient({
      status: "all",
    });

    expect(billingStates.get("ada-1")).toEqual({
      status: "paid",
      paymentRequestId: "pr_1",
    });
  });
});

describe("listWorkItemBillingStates", () => {
  it("reads one client's payment requests", async () => {
    const { service, deps } = setup({
      paymentRequests: [aPaymentRequest({ id: "pr_1", workItemIds: ["a"] })],
    });

    const states = await service.listWorkItemBillingStates("ada");

    expect(deps.paymentRequests.listByUid).toHaveBeenCalledWith("ada");
    expect(states.get("a")).toEqual({
      status: "billed",
      paymentRequestId: "pr_1",
    });
  });
});

describe("listPaymentRequestWorkItems", () => {
  it("lists the request's items in the order it bills them", async () => {
    const { service } = setup({
      items: [buildItem({ id: "first" }), buildItem({ id: "second" })],
    });

    const items = await service.listPaymentRequestWorkItems(
      aPaymentRequest({ uid: "ada", workItemIds: ["second", "first"] }),
    );

    expect(items.map(({ id }) => id)).toEqual(["second", "first"]);
  });

  it("skips deleted items and any that aren't the client's", async () => {
    const { service } = setup({
      items: [buildItem({ id: "own" }), buildItem({ id: "other", uid: "x" })],
    });

    const items = await service.listPaymentRequestWorkItems(
      aPaymentRequest({ uid: "ada", workItemIds: ["own", "gone", "other"] }),
    );

    expect(items.map(({ id }) => id)).toEqual(["own"]);
  });

  it("reads nothing for a request that bills no items", async () => {
    const { service, deps } = setup();

    await expect(
      service.listPaymentRequestWorkItems(aPaymentRequest()),
    ).resolves.toEqual([]);
    expect(deps.workItems.findByIds).not.toHaveBeenCalled();
  });
});

describe("updateWorkItem", () => {
  it("applies the changes and stamps the update", async () => {
    const { service } = setup({ items: [buildItem()] });

    const updated = await service.updateWorkItem("item-1", {
      status: "in_review",
      order: 3,
    });

    expect(updated).toEqual(
      buildItem({ status: "in_review", order: 3, updatedAt: now }),
    );
  });

  it("leaves fields the admin didn't send alone", async () => {
    const { service } = setup({
      items: [buildItem({ doneWhen: "Shipped." })],
    });

    const updated = await service.updateWorkItem("item-1", { kind: "bug" });

    expect(updated.doneWhen).toBe("Shipped.");
    expect(updated.where).toBe("Home");
  });

  it("clears the done-when check when asked to", async () => {
    const { service } = setup({
      items: [buildItem({ doneWhen: "Shipped." })],
    });

    const updated = await service.updateWorkItem("item-1", { doneWhen: null });

    expect(updated.doneWhen).toBeUndefined();
  });

  it("moves the item to another day", async () => {
    const { service } = setup({ items: [buildItem()] });
    const day = new Date("2025-03-14T00:00:00.000Z");

    const updated = await service.updateWorkItem("item-1", { createdAt: day });

    expect(updated.createdAt).toEqual(day);
    expect(updated.updatedAt).toEqual(now);
  });

  it("keeps the stored time when the day stays the same", async () => {
    const addedAt = new Date("2026-12-01T15:45:00.000Z");
    const { service } = setup({ items: [buildItem({ createdAt: addedAt })] });

    const updated = await service.updateWorkItem("item-1", {
      createdAt: new Date("2026-12-01T00:00:00.000Z"),
    });

    expect(updated.createdAt).toEqual(addedAt);
  });

  // Billing only stops deletion; the item's details stay editable.
  it("edits an item that is already billed", async () => {
    const { service } = setup({
      items: [buildItem()],
      paymentRequests: [aPaymentRequest({ workItemIds: ["item-1"] })],
    });

    const updated = await service.updateWorkItem("item-1", {
      kind: "bug",
      status: "done",
      change: "Swap the hero video.",
    });

    expect(updated).toMatchObject({ kind: "bug", status: "done", uid: "ada" });
  });

  it("throws for an unknown item", async () => {
    const { service } = setup();

    await expect(
      service.updateWorkItem("missing", { status: "done" }),
    ).rejects.toThrow(WorkItemNotFoundError);
  });
});

describe("deleteWorkItem", () => {
  it("deletes the item", async () => {
    const { service, store } = setup({ items: [buildItem()] });

    await service.deleteWorkItem("item-1");

    expect(store.has("item-1")).toBe(false);
  });

  it("throws for an unknown item", async () => {
    const { service } = setup();

    await expect(service.deleteWorkItem("missing")).rejects.toThrow(
      WorkItemNotFoundError,
    );
  });

  it.each([
    ["open", "billed"],
    ["processing", "billed"],
    ["paid", "paid"],
  ] as const)(
    "keeps an item on a %s payment request",
    async (status, billingStatus) => {
      const { service, store } = setup({
        items: [buildItem()],
        paymentRequests: [aPaymentRequest({ status, workItemIds: ["item-1"] })],
      });

      const deleting = service.deleteWorkItem("item-1");

      await expect(deleting).rejects.toThrow(WorkItemBilledError);
      await expect(deleting).rejects.toMatchObject({ billingStatus });
      expect(store.has("item-1")).toBe(true);
    },
  );

  it("deletes an item whose payment request was canceled", async () => {
    const { service, store } = setup({
      items: [buildItem()],
      paymentRequests: [
        aPaymentRequest({ status: "canceled", workItemIds: ["item-1"] }),
      ],
    });

    await service.deleteWorkItem("item-1");

    expect(store.has("item-1")).toBe(false);
  });
});
