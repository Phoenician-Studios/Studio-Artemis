import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import DemoLinkPage, { metadata } from "@/app/(marketing)/demo/[token]/page";
import { buildDemoGrant } from "@/tests/support/demo-access-fixtures";

const demoAccess = vi.hoisted(() => ({ resolveGrantByToken: vi.fn() }));

vi.mock("next/server", () => ({ connection: async () => undefined }));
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

const token = "T".repeat(43);

const renderPage = async () =>
  render(
    await DemoLinkPage({
      params: Promise.resolve({ token }),
      searchParams: Promise.resolve({}),
    }),
  );

beforeEach(() => {
  vi.clearAllMocks();
  demoAccess.resolveGrantByToken.mockResolvedValue(
    buildDemoGrant({ mode: "link", uid: undefined, tokenHash: "a".repeat(64) }),
  );
});

describe("DemoLinkPage", () => {
  it("opens the demos the link unlocks", async () => {
    await renderPage();

    expect(demoAccess.resolveGrantByToken).toHaveBeenCalledWith(token);
    expect(
      screen.getByRole("heading", { level: 1, name: "Your demos" }),
    ).toBeVisible();
    expect(screen.getByRole("region", { name: "Chat demo" })).toBeVisible();
  });

  it("shows the phone number and the grant's code", async () => {
    demoAccess.resolveGrantByToken.mockResolvedValue(
      buildDemoGrant({ channels: ["phone"], phoneCode: "042137" }),
    );
    await renderPage();

    const phone = screen.getByRole("region", { name: "Phone demo" });
    expect(phone).toHaveTextContent("+1 (555) 010-2030");
    expect(phone).toHaveTextContent("042137");
  });

  it("chats under the link, sending its token in the request body", async () => {
    const fetch = vi.fn(
      async () => new Response(JSON.stringify({ error: "x" }), { status: 503 }),
    );
    vi.stubGlobal("fetch", fetch);
    await renderPage();

    await userEvent.click(screen.getByRole("button", { name: "Start a chat" }));

    await waitFor(() =>
      expect(fetch).toHaveBeenCalledWith(
        "/api/receptionist/chats",
        expect.objectContaining({ body: JSON.stringify({ token }) }),
      ),
    );
    vi.unstubAllGlobals();
  });

  it("says kindly that an unknown, expired or revoked link isn't available", async () => {
    demoAccess.resolveGrantByToken.mockResolvedValue(undefined);

    await renderPage();

    expect(
      screen.getByRole("heading", { name: "This demo link isn't available" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("region", { name: "Chat demo" }),
    ).not.toBeInTheDocument();
  });

  it("stays out of search results and never leaks the token as a referrer", () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
    expect(metadata.referrer).toBe("no-referrer");
  });
});
