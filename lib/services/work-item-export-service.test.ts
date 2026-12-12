// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { ClientNotFoundError } from "@/lib/services/admin-client-service";
import { createWorkItemExportService } from "@/lib/services/work-item-export-service";
import type { User, WorkItem } from "@/lib/types/models";

const header =
  "Order,Priority,Status,Type,Where,Exact change,Done when / dependency";

const ada: User = {
  id: "ada-uid",
  email: "ada@example.com",
  displayName: "Ada Lovelace",
  role: "client",
  stripeCustomerId: null,
  createdAt: new Date("2026-11-01T00:00:00Z"),
};

const createdAt = new Date("2026-12-01T09:00:00Z");

const item = (order: number, where: string): WorkItem => ({
  id: `item-${order}`,
  uid: ada.id,
  order,
  priority: "next",
  kind: "bug",
  status: "in_progress",
  where,
  change: "Fix it.",
  source: "portal",
  createdBy: ada.id,
  createdAt,
  updatedAt: createdAt,
});

const setup = (accounts: User[] = [ada]) => {
  const workItems = {
    listByUid: vi
      .fn()
      .mockResolvedValue([item(1, "Header"), item(2, "Footer")]),
  };
  const users = {
    findById: vi.fn(async (uid: string) =>
      accounts.find(({ id }) => id === uid),
    ),
  };
  const service = createWorkItemExportService({
    workItems,
    users,
    now: () => new Date("2026-12-12T10:00:00Z"),
  });
  return { service, workItems, users };
};

describe("exportForClient", () => {
  it("writes the client's own items, in order, as a dated sheet", async () => {
    const { service, workItems } = setup();

    const sheet = await service.exportForClient(ada.id);

    expect(workItems.listByUid).toHaveBeenCalledWith(ada.id);
    expect(sheet).toEqual({
      filename: "work-items-2026-12-12.csv",
      csv:
        `﻿${header}\r\n` +
        "1,Next,In progress,Bug,Header,Fix it.,\r\n" +
        "2,Next,In progress,Bug,Footer,Fix it.,",
    });
  });
});

describe("exportForAdmin", () => {
  it("names the file after the client", async () => {
    const { service, workItems } = setup();

    const sheet = await service.exportForAdmin(ada.id);

    expect(workItems.listByUid).toHaveBeenCalledWith(ada.id);
    expect(sheet.filename).toBe("work-items-ada-lovelace-2026-12-12.csv");
    expect(sheet.csv).toContain("2,Next,In progress,Bug,Footer,Fix it.,");
  });

  it("falls back to the email for a client without a name", async () => {
    const { service } = setup([{ ...ada, displayName: null }]);

    expect((await service.exportForAdmin(ada.id)).filename).toBe(
      "work-items-ada-example-com-2026-12-12.csv",
    );
  });

  it("throws for an account that doesn't exist", async () => {
    const { service } = setup([]);

    await expect(service.exportForAdmin("ghost")).rejects.toBeInstanceOf(
      ClientNotFoundError,
    );
  });
});
