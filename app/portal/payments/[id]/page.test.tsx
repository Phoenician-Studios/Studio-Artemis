import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PortalPaymentPage from "@/app/portal/payments/[id]/page";
import {
  aPayment,
  aPaymentRequest,
  aWorkItem,
} from "@/tests/support/portal-fixtures";

const portal = vi.hoisted(() => ({ findPaymentEntry: vi.fn() }));
const workItems = vi.hoisted(() => ({ listPaymentRequestWorkItems: vi.fn() }));
const requireUser = vi.hoisted(() => vi.fn());
const notFound = vi.hoisted(() =>
  vi.fn(() => {
    throw new Error("NEXT_HTTP_ERROR_FALLBACK;404");
  }),
);

const loadReturnedCheckout = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  notFound,
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock(
  "@/app/portal/billing/load-returned-checkout",
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import("@/app/portal/billing/load-returned-checkout")
    >()),
    loadReturnedCheckout,
  }),
);
vi.mock("@/lib/auth/current-user", () => ({ requireUser }));
vi.mock("@/lib/services/client-portal-service", () => ({
  getClientPortalService: () => portal,
}));
vi.mock("@/lib/services/work-item-service", () => ({
  getWorkItemService: () => workItems,
}));
vi.mock("@/lib/services/billing-service", () => ({
  isBillingTestMode: () => true,
}));
vi.mock("@/app/portal/payments/actions", () => ({
  startPaymentRequestCheckout: vi.fn(),
}));
vi.mock("@/lib/stripe/browser", () => ({ getStripeJs: () => null }));

const renderPage = async (id: string, query: Record<string, string> = {}) =>
  render(
    await PortalPaymentPage({
      params: Promise.resolve({ id }),
      searchParams: Promise.resolve(query),
    }),
  );

beforeEach(() => {
  vi.clearAllMocks();
  requireUser.mockResolvedValue({ uid: "ada", isAdmin: false });
  loadReturnedCheckout.mockResolvedValue(null);
  workItems.listPaymentRequestWorkItems.mockResolvedValue([]);
});

describe("PortalPaymentPage", () => {
  it("itemises a due request with a Pay button", async () => {
    portal.findPaymentEntry.mockResolvedValue({
      kind: "request",
      request: aPaymentRequest(),
    });

    await renderPage("pr_1");

    expect(requireUser).toHaveBeenCalledWith("/portal/payments/pr_1");
    expect(portal.findPaymentEntry).toHaveBeenCalledWith("ada", "pr_1");
    expect(
      screen.getByRole("heading", { level: 1, name: "Payment request" }),
    ).toBeVisible();
    expect(screen.getByText("Homepage design")).toBeVisible();
    expect(screen.getAllByRole("button", { name: "Pay $2,000" })).toHaveLength(
      2,
    );
    expect(screen.getByText(/Test mode/)).toBeVisible();
  });

  it("shows a paid request without a Pay button", async () => {
    portal.findPaymentEntry.mockResolvedValue({
      kind: "request",
      request: aPaymentRequest({ status: "paid", paidAt: new Date() }),
    });

    await renderPage("pr_1", { checkout: "success" });

    expect(screen.getByText("Paid", { selector: "span" })).toBeVisible();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByText(/processing/)).not.toBeInTheDocument();
  });

  it("offers no receipt for a request the studio recorded as paid", async () => {
    portal.findPaymentEntry.mockResolvedValue({
      kind: "request",
      request: aPaymentRequest({
        status: "paid",
        source: "manual",
        paidAt: new Date("2025-03-14T00:00:00.000Z"),
      }),
    });

    await renderPage("pr_1");

    expect(screen.getByText("Recorded by the studio")).toBeVisible();
    expect(
      screen.queryByRole("link", { name: "Download receipt" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("says the payment is processing after Checkout, until the webhook lands", async () => {
    portal.findPaymentEntry.mockResolvedValue({
      kind: "request",
      request: aPaymentRequest(),
    });

    await renderPage("pr_1", { checkout: "success" });

    expect(screen.getByRole("status")).toHaveTextContent(/processing/);
  });

  it("hides Pay for the request the client just paid, until the webhook lands", async () => {
    portal.findPaymentEntry.mockResolvedValue({
      kind: "request",
      request: aPaymentRequest({ id: "pr_1" }),
    });
    loadReturnedCheckout.mockResolvedValue({
      paymentRequestId: "pr_1",
      sessionId: "cs_done",
    });
    const query = { checkout: "success", session_id: "cs_done" };

    await renderPage("pr_1", query);

    expect(loadReturnedCheckout).toHaveBeenCalledWith("ada", query);
    expect(screen.getByRole("status")).toHaveTextContent(/processing/);
    expect(
      screen.queryByRole("button", { name: "Pay $2,000" }),
    ).not.toBeInTheDocument();
  });

  it("offers Pay again once that Checkout's bank debit has failed", async () => {
    portal.findPaymentEntry.mockResolvedValue({
      kind: "request",
      request: aPaymentRequest({
        id: "pr_1",
        failedCheckoutSessionIds: ["cs_done"],
      }),
    });
    loadReturnedCheckout.mockResolvedValue({
      paymentRequestId: "pr_1",
      sessionId: "cs_done",
    });

    await renderPage("pr_1", { checkout: "success", session_id: "cs_done" });

    expect(screen.getAllByRole("button", { name: "Pay $2,000" })).toHaveLength(
      2,
    );
  });

  it("shows a payment made outside a request", async () => {
    portal.findPaymentEntry.mockResolvedValue({
      kind: "payment",
      payment: aPayment(),
    });

    await renderPage("cs_1");

    expect(
      screen.getByRole("heading", { level: 1, name: "Payment" }),
    ).toBeVisible();
    expect(screen.getByText("Project deposit")).toBeVisible();
  });

  it("is a 404 for someone else's payment", async () => {
    portal.findPaymentEntry.mockResolvedValue(undefined);

    await expect(renderPage("pr_theirs")).rejects.toThrow("404");
  });

  it("lists the changes a request covers, once it is the client's own", async () => {
    const request = aPaymentRequest({ workItemIds: ["wi_1"] });
    portal.findPaymentEntry.mockResolvedValue({ kind: "request", request });
    workItems.listPaymentRequestWorkItems.mockResolvedValue([
      aWorkItem({ id: "wi_1", kind: "bug", where: "Contact form" }),
    ]);

    await renderPage("pr_1");

    expect(workItems.listPaymentRequestWorkItems).toHaveBeenCalledWith(request);
    expect(
      screen.getByRole("list", { name: "Changes this request covers" }),
    ).toHaveTextContent("Contact form");
  });

  it("reads no work items for someone else's request", async () => {
    portal.findPaymentEntry.mockResolvedValue(undefined);

    await expect(renderPage("pr_theirs")).rejects.toThrow("404");
    expect(workItems.listPaymentRequestWorkItems).not.toHaveBeenCalled();
  });

  it("reads no work items for a payment made outside a request", async () => {
    portal.findPaymentEntry.mockResolvedValue({
      kind: "payment",
      payment: aPayment(),
    });

    await renderPage("cs_1");

    expect(workItems.listPaymentRequestWorkItems).not.toHaveBeenCalled();
  });
});
