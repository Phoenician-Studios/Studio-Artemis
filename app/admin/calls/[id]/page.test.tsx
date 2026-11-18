import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminCallPage from "@/app/admin/calls/[id]/page";
import { CallNotFoundError } from "@/lib/services/receptionist-errors";
import { buildDemoGrant } from "@/tests/support/demo-access-fixtures";
import { buildReceptionistCall } from "@/tests/support/receptionist-fixtures";

const adminCalls = vi.hoisted(() => ({
  getCall: vi.fn(),
  getCallGrant: vi.fn(),
}));
const requireAdmin = vi.hoisted(() => vi.fn());
const notFound = vi.hoisted(() =>
  vi.fn(() => {
    throw new Error("NEXT_HTTP_ERROR_FALLBACK;404");
  }),
);

vi.mock("next/navigation", () => ({ notFound }));
vi.mock("@/lib/auth/current-user", () => ({ requireAdmin }));
vi.mock("@/lib/services/admin-call-service", () => ({
  getAdminCallService: () => adminCalls,
}));

const callId = "x".repeat(43);

const renderPage = async (id = callId) =>
  render(
    await AdminCallPage({
      params: Promise.resolve({ id }),
      searchParams: Promise.resolve({}),
    }),
  );

beforeEach(() => {
  vi.clearAllMocks();
  requireAdmin.mockResolvedValue({ uid: "admin-uid", isAdmin: true });
  adminCalls.getCall.mockResolvedValue(buildReceptionistCall());
  adminCalls.getCallGrant.mockResolvedValue(undefined);
});

const term = (name: string) =>
  screen.getByText(name, { selector: "dt" }).nextElementSibling;

describe("AdminCallPage", () => {
  it("lets only admins in, before reading the call", async () => {
    requireAdmin.mockRejectedValue(new Error("NEXT_HTTP_ERROR_FALLBACK;404"));

    await expect(renderPage()).rejects.toThrow("404");
    expect(requireAdmin).toHaveBeenCalledWith(`/admin/calls/${callId}`);
    expect(adminCalls.getCall).not.toHaveBeenCalled();
  });

  it("shows the summary, the details taken and the transcript", async () => {
    await renderPage();

    expect(
      screen.getByRole("heading", { level: 1, name: "Grace Hopper" }),
    ).toBeVisible();
    expect(
      screen.getByText(
        "Grace wants a mobile app and asked for a call on Friday morning.",
      ),
    ).toBeVisible();
    expect(screen.getByText("Discovery call requested")).toBeVisible();
    expect(
      screen.getByRole("log", { name: "Call transcript" }),
    ).toHaveTextContent("I'd like to book a call about a mobile app.");
  });

  it("shows the channel and the grant a chat ran under", async () => {
    adminCalls.getCall.mockResolvedValue(
      buildReceptionistCall({ channel: "chat", grantId: "grant-1" }),
    );
    adminCalls.getCallGrant.mockResolvedValue(
      buildDemoGrant({
        mode: "link",
        uid: undefined,
        tokenHash: "a".repeat(64),
        minutesUsed: 2.25,
        expiresAt: new Date("2099-01-01T00:00:00.000Z"),
      }),
    );

    await renderPage();

    expect(screen.getByText(/^Chat, /)).toBeVisible();
    expect(screen.getByRole("heading", { name: "Demo access" })).toBeVisible();
    expect(term("Grant")).toHaveTextContent("grant-1");
    expect(term("Access")).toHaveTextContent("Private link");
    expect(term("Minutes used")).toHaveTextContent("2.3 of 30");
    expect(term("Status")).toHaveTextContent("Active");
  });

  it("leaves out demo access for a public browser call", async () => {
    await renderPage();

    expect(
      screen.queryByRole("heading", { name: "Demo access" }),
    ).not.toBeInTheDocument();
  });

  it("explains a call that never got a summary", async () => {
    adminCalls.getCall.mockResolvedValue(
      buildReceptionistCall({
        lead: undefined,
        summary: undefined,
        status: "active",
      }),
    );

    await renderPage();

    expect(
      screen.getByRole("heading", { level: 1, name: "Anonymous caller" }),
    ).toBeVisible();
    expect(screen.getByText(/left without hanging up/)).toBeVisible();
  });

  it("is a 404 for a malformed or unknown call id", async () => {
    await expect(renderPage("../requests")).rejects.toThrow("404");
    expect(adminCalls.getCall).not.toHaveBeenCalled();

    adminCalls.getCall.mockRejectedValue(new CallNotFoundError());
    await expect(renderPage()).rejects.toThrow("404");
  });
});
