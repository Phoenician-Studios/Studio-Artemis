import { describe, expect, it, vi } from "vitest";
import PortalWorkItemsPage from "@/app/portal/work-items/page";

const redirect = vi.hoisted(() =>
  vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
);

vi.mock("next/navigation", () => ({ redirect }));

describe("PortalWorkItemsPage", () => {
  it("sends old links to the changes tab of Requests", () => {
    expect(() => PortalWorkItemsPage()).toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledWith("/portal/requests?tab=changes");
  });
});
