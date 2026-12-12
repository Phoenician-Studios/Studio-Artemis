import { describe, expect, it, vi } from "vitest";
import AdminWorkItemsPage from "@/app/admin/work-items/page";

const redirect = vi.hoisted(() =>
  vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
);

vi.mock("next/navigation", () => ({ redirect }));

const visit = (searchParams: Record<string, string | string[]> = {}) =>
  AdminWorkItemsPage({
    params: Promise.resolve({}),
    searchParams: Promise.resolve(searchParams),
  });

describe("AdminWorkItemsPage", () => {
  it("sends old links to the changes tab of Requests", async () => {
    await expect(visit()).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenLastCalledWith("/admin?tab=changes");
  });

  it("keeps the client and status filters", async () => {
    await expect(visit({ client: "ada", status: "done" })).rejects.toThrow(
      "NEXT_REDIRECT",
    );
    expect(redirect).toHaveBeenLastCalledWith(
      "/admin?tab=changes&client=ada&status=done",
    );
  });

  it("drops filters that aren't valid", async () => {
    await expect(visit({ client: "a/b", status: "shipped" })).rejects.toThrow(
      "NEXT_REDIRECT",
    );
    expect(redirect).toHaveBeenLastCalledWith("/admin?tab=changes");
  });
});
