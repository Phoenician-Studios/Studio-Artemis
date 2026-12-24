import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PortalRequestPage from "@/app/portal/requests/[id]/page";
import type { Agreement } from "@/lib/types/models";
import { aSignature, anAgreement } from "@/tests/support/agreement-fixtures";
import {
  aPayment,
  aPaymentRequest,
  aProjectRequest,
} from "@/tests/support/portal-fixtures";

const portal = vi.hoisted(() => ({ findProject: vi.fn() }));
const signing = vi.hoisted(() => ({ isOpen: true }));
const linking = vi.hoisted(() => ({ linkOwnRequests: vi.fn() }));
const requireUser = vi.hoisted(() => vi.fn());
const notFound = vi.hoisted(() =>
  vi.fn(() => {
    throw new Error("NEXT_HTTP_ERROR_FALLBACK;404");
  }),
);

vi.mock("next/navigation", () => ({ notFound }));
vi.mock("@/lib/auth/current-user", () => ({ requireUser }));
vi.mock("@/lib/agreements/is-signing-open", () => ({
  isSigningOpen: async () => signing.isOpen,
}));
vi.mock("@/app/portal/requests/[id]/actions", () => ({
  signAgreement: vi.fn(),
}));
vi.mock("@/lib/services/account-linking-service", () => ({
  getAccountLinkingService: () => linking,
}));
vi.mock("@/lib/services/agreement-service", () => ({
  getAgreementService: () => ({
    viewAgreement: (_request: unknown, agreement: Agreement) => ({
      state: agreement.signature ? "signed" : "ready",
      document: aSignature().document,
      version: "v1",
    }),
  }),
}));
vi.mock("@/lib/services/client-portal-service", () => ({
  getClientPortalService: () => portal,
}));

const renderPage = async (id = "req_1") =>
  render(
    await PortalRequestPage({
      params: Promise.resolve({ id }),
      searchParams: Promise.resolve({}),
    }),
  );

const paymentsSection = () => screen.getByRole("region", { name: "Payments" });

beforeEach(() => {
  vi.clearAllMocks();
  signing.isOpen = true;
  requireUser.mockResolvedValue({ uid: "ada" });
  portal.findProject.mockResolvedValue({
    request: aProjectRequest({
      title: "Google Analytics Setup",
      status: "won",
      deliveryStatus: "in_review",
    }),
    payments: [
      aPayment({ id: "cs_1", amount: 100000, status: "paid" }),
      aPayment({ id: "cs_2", paymentRequestId: "pr_1", amount: 50000 }),
    ],
    paymentEntries: [
      { kind: "request", request: aPaymentRequest({ id: "pr_1" }) },
      { kind: "payment", payment: aPayment({ id: "cs_1", amount: 100000 }) },
    ],
  });
});

describe("PortalRequestPage", () => {
  it("titles the project by its name and shows where the work stands", async () => {
    await renderPage();

    expect(
      screen.getByRole("heading", { level: 1, name: "Google Analytics Setup" }),
    ).toBeVisible();
    expect(screen.getByText("In review")).toBeVisible();
    expect(requireUser).toHaveBeenCalledWith("/portal/requests/req_1");
    expect(portal.findProject).toHaveBeenCalledWith("ada", "req_1");
  });

  it("lists the project's payments with what's been paid to date", async () => {
    await renderPage();

    const section = paymentsSection();
    expect(within(section).getByText("Paid to date")).toBeVisible();
    expect(within(section).getByText("$1,500")).toBeVisible();
    expect(
      within(section).getByRole("link", { name: "Project deposit" }),
    ).toHaveAttribute("href", "/portal/payments/cs_1");
    expect(
      within(section).getByRole("link", {
        name: "Homepage design and 1 more service",
      }),
    ).toHaveAttribute("href", "/portal/payments/pr_1");
  });

  it("is a 404 for a project the client doesn't own", async () => {
    portal.findProject.mockResolvedValue(undefined);

    await expect(renderPage("req_theirs")).rejects.toThrow("404");
  });
});

describe("the project's agreement", () => {
  const showProject = async (agreement?: Agreement) => {
    portal.findProject.mockResolvedValue({
      request: aProjectRequest({ id: "req_1", agreement }),
      payments: [],
      paymentEntries: [
        {
          kind: "request",
          request: aPaymentRequest({ id: "agreement-req_1", amount: 59_900 }),
        },
      ],
    });
    await renderPage();
    return screen.queryByRole("region", { name: "Your agreement" });
  };

  it("can be signed while signing is open", async () => {
    await showProject(anAgreement());

    expect(
      screen.getByRole("button", { name: "Sign agreement" }),
    ).toBeVisible();
  });

  it("leads to its first payment once signed", async () => {
    await showProject(anAgreement({ signature: aSignature() }));

    expect(
      screen.getByRole("link", { name: "Pay $599 to start" }),
    ).toHaveAttribute("href", "/portal/payments/agreement-req_1");
  });

  it("stays hidden until signing opens, unless it is signed", async () => {
    signing.isOpen = false;

    expect(await showProject(anAgreement())).toBeNull();
    expect(
      await showProject(anAgreement({ signature: aSignature() })),
    ).toBeVisible();
  });

  it("is left out of a project without one", async () => {
    expect(await showProject()).toBeNull();
  });
});

it("still opens when linking the client's guest requests fails", async () => {
  const logged = vi.spyOn(console, "error").mockImplementation(() => {});
  linking.linkOwnRequests.mockRejectedValueOnce(new Error("down"));

  await renderPage();

  expect(paymentsSection()).toBeVisible();
  expect(logged).toHaveBeenCalled();
  logged.mockRestore();
});
