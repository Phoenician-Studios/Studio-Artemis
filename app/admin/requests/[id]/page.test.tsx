import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminRequestPage from "@/app/admin/requests/[id]/page";
import { ProjectRequestNotFoundError } from "@/lib/services/project-request-errors";
import {
  buildProjectRequest,
  buildRequestPayment,
} from "@/tests/support/billing-fixtures";
import {
  aPaymentRequest,
  aSubscriptionRequest,
} from "@/tests/support/portal-fixtures";

const adminRequests = vi.hoisted(() => ({ getRequestDetail: vi.fn() }));
const requireAdmin = vi.hoisted(() => vi.fn());
const notFound = vi.hoisted(() =>
  vi.fn(() => {
    throw new Error("NEXT_HTTP_ERROR_FALLBACK;404");
  }),
);

vi.mock("next/navigation", () => ({ notFound }));
vi.mock("@/lib/auth/current-user", () => ({ requireAdmin }));
vi.mock("@/app/admin/actions", () => ({
  cancelPaymentRequest: vi.fn(),
  cancelSubscriptionRequest: vi.fn(),
  updatePaymentRequest: vi.fn(),
  updateSubscriptionRequest: vi.fn(),
  createProjectPaymentRequest: vi.fn(),
  createProjectSubscriptionRequest: vi.fn(),
  changeRequestStatus: vi.fn(),
  createPaymentLink: vi.fn(),
  createMonthlyPlanLink: vi.fn(),
  changeMonthlyPlanAmount: vi.fn(),
}));
vi.mock("@/app/admin/project-actions", () => ({
  changeDeliveryStatus: vi.fn(),
  updateProject: vi.fn(),
  deleteProject: vi.fn(),
}));
vi.mock("@/app/admin/manual-payment-actions", () => ({
  recordManualPayment: vi.fn(),
  updateManualPayment: vi.fn(),
  deleteManualPayment: vi.fn(),
}));
vi.mock("@/lib/services/admin-request-service", () => ({
  getAdminRequestService: () => adminRequests,
}));

const renderPage = async (id = "request-1") =>
  render(
    await AdminRequestPage({
      params: Promise.resolve({ id }),
      searchParams: Promise.resolve({}),
    }),
  );

beforeEach(() => {
  vi.clearAllMocks();
  requireAdmin.mockResolvedValue({ uid: "admin-uid", isAdmin: true });
  adminRequests.getRequestDetail.mockResolvedValue({
    request: buildProjectRequest({ status: "quoted" }),
    payments: [buildRequestPayment()],
    paymentRequests: [],
    subscriptionRequests: [],
    plans: [],
    clientProjects: [],
  });
});

describe("AdminRequestPage", () => {
  it("offers a payment request when the client has an account", async () => {
    adminRequests.getRequestDetail.mockResolvedValue({
      request: buildProjectRequest({ uid: "ada-uid" }),
      payments: [],
      paymentRequests: [],
      subscriptionRequests: [aSubscriptionRequest()],
      plans: [],
      clientProjects: [],
    });

    await renderPage();

    expect(
      screen.getByRole("heading", { name: "Payment requests" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Request payment" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Create payment link" }),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Plan requests" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Withdraw Website care" }),
    ).toBeVisible();
    // One way to set up a plan: through the portal.
    expect(
      screen.getAllByRole("button", { name: "Set up monthly plan" }),
    ).toHaveLength(1);
  });

  it("leaves payment requests out for a guest, who has no portal", async () => {
    await renderPage();

    expect(
      screen.queryByRole("heading", { name: "Payment requests" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Plan requests" }),
    ).not.toBeInTheDocument();
    // The guest still gets a plan, through a Checkout link.
    expect(
      screen.getByRole("button", { name: "Set up monthly plan" }),
    ).toBeVisible();
  });

  it("records payments made outside Stripe and totals what was paid", async () => {
    adminRequests.getRequestDetail.mockResolvedValue({
      request: buildProjectRequest(),
      payments: [
        buildRequestPayment({ status: "paid", amount: 100000 }),
        buildRequestPayment({
          id: "pay_manual",
          checkoutSessionId: null,
          description: "Bank transfer",
          status: "paid",
          amount: 50000,
          source: "manual",
        }),
      ],
      paymentRequests: [],
      subscriptionRequests: [],
      plans: [],
      clientProjects: [],
    });

    await renderPage();

    expect(
      screen.getByRole("button", { name: "Record payment" }),
    ).toBeVisible();
    expect(screen.getByText("$1,500")).toBeVisible();
    expect(
      screen.getAllByRole("button", { name: /Edit payment/ }),
    ).toHaveLength(1);
  });

  it("offers to edit and, once nothing is billed on it, delete the project", async () => {
    adminRequests.getRequestDetail.mockResolvedValue({
      request: buildProjectRequest(),
      payments: [],
      paymentRequests: [aPaymentRequest({ status: "canceled" })],
      subscriptionRequests: [],
      plans: [],
      clientProjects: [],
    });

    await renderPage();

    expect(screen.getByRole("button", { name: "Edit project" })).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Delete project" }),
    ).toBeEnabled();
  });

  it("keeps a project with payments, and says why", async () => {
    await renderPage();

    const deleteButton = screen.getByRole("button", { name: "Delete project" });
    expect(deleteButton).toBeDisabled();
    expect(deleteButton).toHaveAccessibleDescription(
      "A signed agreement, payments, a plan or open requests are tied to this project, so it can't be deleted. Payments you recorded yourself can be deleted first.",
    );
  });

  it("lets only admins in, before reading the request", async () => {
    requireAdmin.mockRejectedValue(new Error("NEXT_HTTP_ERROR_FALLBACK;404"));

    await expect(renderPage()).rejects.toThrow("404");
    expect(requireAdmin).toHaveBeenCalledWith("/admin/requests/request-1");
    expect(adminRequests.getRequestDetail).not.toHaveBeenCalled();
  });

  it("shows the request, its status and its payments", async () => {
    await renderPage();

    // Named by its services until the studio names it.
    expect(
      screen.getByRole("heading", { level: 1, name: "Web application" }),
    ).toBeVisible();
    expect(screen.getByText("Grace Hopper, Navy")).toBeVisible();
    expect(screen.getByRole("combobox", { name: "Status" })).toHaveTextContent(
      "Quoted",
    );
    // Delivery starts once the project is won.
    expect(
      screen.queryByRole("combobox", { name: "Delivery status" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Project deposit (50%)")).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Request payment" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Set up monthly plan" }),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Monthly plans" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "All requests" })).toHaveAttribute(
      "href",
      "/admin",
    );
  });

  it("titles a won project by its name and sets where its work stands", async () => {
    adminRequests.getRequestDetail.mockResolvedValue({
      request: buildProjectRequest({
        title: "Google Analytics Setup",
        status: "won",
      }),
      payments: [],
      paymentRequests: [],
      subscriptionRequests: [],
      plans: [],
      clientProjects: [],
    });

    await renderPage();

    expect(
      screen.getByRole("heading", { level: 1, name: "Google Analytics Setup" }),
    ).toBeVisible();
    expect(
      screen.getByRole("combobox", { name: "Delivery status" }),
    ).toHaveTextContent("In progress");
  });

  it("is a 404 for an unknown request", async () => {
    adminRequests.getRequestDetail.mockRejectedValue(
      new ProjectRequestNotFoundError("missing"),
    );

    await expect(renderPage("missing")).rejects.toThrow("404");
  });

  it("is a 404 for an id that can't be a document", async () => {
    await expect(renderPage("..")).rejects.toThrow("404");
    expect(adminRequests.getRequestDetail).not.toHaveBeenCalled();
  });
});
