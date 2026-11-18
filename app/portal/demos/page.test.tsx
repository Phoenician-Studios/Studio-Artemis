import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PortalDemosPage, { metadata } from "@/app/portal/demos/page";
import { buildDemoGrant } from "@/tests/support/demo-access-fixtures";

const demoAccess = vi.hoisted(() => ({ resolveGrantForUser: vi.fn() }));
const requireUser = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth/current-user", () => ({ requireUser }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/services/receptionist-service", () => ({
  isReceptionistDemoAvailable: () => true,
}));
vi.mock("@/lib/services/demo-access-service", () => ({
  getDemoAccessService: () => demoAccess,
}));
vi.mock("@/lib/services/demo-phone-service", () => ({
  getAvailableDemoPhoneNumber: () => "+15550102030",
}));

const renderPage = async () => render(await PortalDemosPage());

beforeEach(() => {
  vi.clearAllMocks();
  requireUser.mockResolvedValue({ uid: "grace-uid", isAdmin: false });
  demoAccess.resolveGrantForUser.mockResolvedValue(buildDemoGrant());
});

describe("PortalDemosPage", () => {
  it("asks for a session before reading any grant", async () => {
    requireUser.mockRejectedValue(new Error("NEXT_REDIRECT"));

    await expect(renderPage()).rejects.toThrow("NEXT_REDIRECT");
    expect(requireUser).toHaveBeenCalledWith("/portal/demos");
    expect(demoAccess.resolveGrantForUser).not.toHaveBeenCalled();
  });

  it("shows what is unlocked on the account", async () => {
    await renderPage();

    expect(demoAccess.resolveGrantForUser).toHaveBeenCalledWith("grace-uid");
    expect(
      screen.getByRole("heading", { level: 1, name: "Demos" }),
    ).toBeVisible();
    expect(screen.getByRole("region", { name: "Chat demo" })).toBeVisible();
  });

  it("shows the phone number and the grant's code", async () => {
    demoAccess.resolveGrantForUser.mockResolvedValue(
      buildDemoGrant({ channels: ["phone"], phoneCode: "042137" }),
    );
    await renderPage();

    const phone = screen.getByRole("region", { name: "Phone demo" });
    expect(phone).toHaveTextContent("+1 (555) 010-2030");
    expect(phone).toHaveTextContent("042137");
  });

  it("points to the request form while nothing is unlocked", async () => {
    demoAccess.resolveGrantForUser.mockResolvedValue(undefined);

    await renderPage();

    expect(screen.getByText("No demos unlocked yet")).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Request a demo" }),
    ).toHaveAttribute("href", "/ai-assistants#demo");
  });

  it("is kept out of search results", () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });
});
