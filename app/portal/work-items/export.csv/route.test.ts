// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const exportService = vi.hoisted(() => ({ exportForClient: vi.fn() }));
const requireUser = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth/current-user", () => ({ requireUser }));
vi.mock("@/lib/services/work-item-export-service", () => ({
  getWorkItemExportService: () => exportService,
}));

const { GET } = await import("@/app/portal/work-items/export.csv/route");

const sheet = {
  filename: "work-items-2026-12-12.csv",
  csv: "﻿Order,Priority\r\n1,Next",
};

beforeEach(() => {
  vi.clearAllMocks();
  requireUser.mockResolvedValue({ uid: "client-uid", isAdmin: false });
  exportService.exportForClient.mockResolvedValue(sheet);
});

describe("GET /portal/work-items/export.csv", () => {
  it("downloads the signed-in client's own list", async () => {
    const response = await GET();

    expect(requireUser).toHaveBeenCalledWith("/portal/requests?tab=changes");
    expect(exportService.exportForClient).toHaveBeenCalledWith("client-uid");
    expect(response.headers.get("Content-Type")).toBe(
      "text/csv; charset=utf-8",
    );
    expect(response.headers.get("Content-Disposition")).toBe(
      'attachment; filename="work-items-2026-12-12.csv"',
    );
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(new TextDecoder().decode(await response.arrayBuffer())).toBe(
      "Order,Priority\r\n1,Next",
    );
  });

  it("lists nothing for a visitor who isn't signed in", async () => {
    requireUser.mockRejectedValue(new Error("NEXT_REDIRECT"));

    await expect(GET()).rejects.toThrow("NEXT_REDIRECT");
    expect(exportService.exportForClient).not.toHaveBeenCalled();
  });
});
