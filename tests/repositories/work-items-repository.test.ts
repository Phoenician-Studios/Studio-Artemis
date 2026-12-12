import { beforeEach, describe, expect, it } from "vitest";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { createWorkItemsRepository } from "@/lib/repositories/work-items-repository";
import type { WorkItemData } from "@/lib/types/models";
import { clearFirestore } from "@/tests/support/emulator";

const workItems = createWorkItemsRepository(getAdminFirestore());

const createdAt = new Date("2026-12-01T00:00:00.000Z");

const buildItem = (overrides: Partial<WorkItemData> = {}): WorkItemData => ({
  uid: "client-uid",
  order: 1,
  priority: "next",
  kind: "content",
  status: "to_do",
  where: "Home",
  change: "Swap the hero photo.",
  source: "portal",
  createdBy: "client-uid",
  createdAt,
  updatedAt: createdAt,
  ...overrides,
});

const idsOf = (items: readonly { id: string }[]) => items.map(({ id }) => id);

beforeEach(clearFirestore);

describe("work items repository", () => {
  it("creates an item with a generated id and reads it back", async () => {
    const created = await workItems.create(
      buildItem({ doneWhen: "New photo shows on phones." }),
    );

    expect(created.id).toEqual(expect.any(String));
    expect(await workItems.findById(created.id)).toEqual(created);
  });

  it("refuses an item that breaks the schema", async () => {
    await expect(workItems.create(buildItem({ order: 0 }))).rejects.toThrow();
  });

  it("creates many items in one write", async () => {
    const created = await workItems.createMany([
      buildItem({ order: 1, source: "import", importId: "import-1" }),
      buildItem({ order: 2, source: "import", importId: "import-1" }),
    ]);

    expect(created).toHaveLength(2);
    expect(new Set(idsOf(created)).size).toBe(2);
    expect(idsOf(await workItems.listByUid("client-uid"))).toEqual(
      idsOf(created),
    );
    expect(await workItems.findById(created[1]?.id ?? "")).toEqual(created[1]);
  });

  it("writes none of the items when one is invalid", async () => {
    await expect(
      workItems.createMany([buildItem(), buildItem({ where: "" })]),
    ).rejects.toThrow();

    expect(await workItems.listByUid("client-uid")).toEqual([]);
  });

  it("lists one client's items by order, then oldest first", async () => {
    const third = await workItems.create(buildItem({ order: 3 }));
    const firstNewer = await workItems.create(
      buildItem({ order: 1, createdAt: new Date("2026-12-02T00:00:00Z") }),
    );
    const firstOlder = await workItems.create(buildItem({ order: 1 }));
    await workItems.create(buildItem({ uid: "someone-else" }));

    const listed = await workItems.listByUid("client-uid");

    expect(idsOf(listed)).toEqual([firstOlder.id, firstNewer.id, third.id]);
  });

  it("finds a client's highest order, or zero for an empty list", async () => {
    expect(await workItems.maxOrderByUid("client-uid")).toBe(0);

    await workItems.create(buildItem({ order: 2 }));
    await workItems.create(buildItem({ order: 7 }));
    await workItems.create(buildItem({ uid: "someone-else", order: 40 }));

    expect(await workItems.maxOrderByUid("client-uid")).toBe(7);
  });

  it("lists every client's items, most recently updated first", async () => {
    const older = await workItems.create(buildItem());
    const newer = await workItems.create(
      buildItem({
        uid: "someone-else",
        updatedAt: new Date("2026-12-05T00:00:00Z"),
      }),
    );

    expect(idsOf(await workItems.listAll())).toEqual([newer.id, older.id]);
  });

  it("updates an item from its stored state", async () => {
    const { id } = await workItems.create(buildItem({ doneWhen: "Shipped." }));

    const updated = await workItems.update(id, (stored) => ({
      ...stored,
      status: "done",
      doneWhen: undefined,
    }));

    expect(updated?.status).toBe("done");
    const stored = await workItems.findById(id);
    expect(stored?.status).toBe("done");
    expect(stored).not.toHaveProperty("doneWhen");
  });

  it("writes nothing when updating an unknown id", async () => {
    expect(await workItems.update("missing", (stored) => stored)).toBe(
      undefined,
    );
    expect(await workItems.findById("missing")).toBeUndefined();
  });

  it("deletes an item and reports whether there was one", async () => {
    const { id } = await workItems.create(buildItem());

    expect(await workItems.delete(id)).toBe(true);
    expect(await workItems.findById(id)).toBeUndefined();
    expect(await workItems.delete(id)).toBe(false);
  });
});
