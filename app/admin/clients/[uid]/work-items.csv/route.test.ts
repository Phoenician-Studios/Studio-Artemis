// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const exportService = vi.hoisted(() => ({ exportForAdmin: vi.fn() }));
const requireAdmin = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth/current-user", () => ({ requireAdmin }));
vi.mock("@/lib/services/work-item-export-service", () => ({
  getWorkItemExportService: () => exportService,
}));

const { ClientNotFoundError } =
  await import("@/lib/services/admin-client-service");
const { GET } = await import("@/app/admin/clients/[uid]/work-items.csv/route");

const download = (uid = "ada-uid") =>
  GET(
    new Request(`http://localhost:3000/admin/clients/${uid}/work-items.csv`),
    {
      params: Promise.resolve({ uid }),
    },
  );

const sheet = {
  filename: "work-items-ada-lovelace-2026-12-12.csv",
  csv: "﻿Order,Priority\r\n1,Next",
};

beforeEach(() => {
  vi.clearAllMocks();
  requireAdmin.mockResolvedValue({ uid: "admin-uid", isAdmin: true });
  exportService.exportForAdmin.mockResolvedValue(sheet);
});

describe("GET /admin/clients/[uid]/work-items.csv", () => {
  it("downloads the client's list for an admin", async () => {
    const response = await download();

    expect(requireAdmin).toHaveBeenCalledWith("/admin/clients/ada-uid");
    expect(exportService.exportForAdmin).toHaveBeenCalledWith("ada-uid");
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe(
      "text/csv; charset=utf-8",
    );
    expect(response.headers.get("Content-Disposition")).toBe(
      'attachment; filename="work-items-ada-lovelace-2026-12-12.csv"',
    );
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(new TextDecoder().decode(await response.arrayBuffer())).toBe(
      "Order,Priority\r\n1,Next",
    );
  });

  it("lists nothing for someone who isn't an admin", async () => {
    requireAdmin.mockRejectedValue(new Error("NEXT_HTTP_ERROR_FALLBACK;404"));

    await expect(download()).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK");
    expect(exportService.exportForAdmin).not.toHaveBeenCalled();
  });

  it("answers 404 for an id that can't be a client's", async () => {
    const response = await download("..");

    expect(response.status).toBe(404);
    expect(exportService.exportForAdmin).not.toHaveBeenCalled();
  });

  it("answers 404 for a client that doesn't exist", async () => {
    exportService.exportForAdmin.mockRejectedValue(
      new ClientNotFoundError("ghost"),
    );

    expect((await download("ghost")).status).toBe(404);
  });
});
