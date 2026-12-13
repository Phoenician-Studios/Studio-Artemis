import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminClientPage from "@/app/admin/clients/[uid]/page";
import { ClientNotFoundError } from "@/lib/services/admin-client-service";
import type { User } from "@/lib/types/models";
import {
  aPaymentRequest,
  aProjectRequest,
  aSubscriptionRequest,
  aWorkItem,
} from "@/tests/support/portal-fixtures";

const adminClients = vi.hoisted(() => ({ getClientDetail: vi.fn() }));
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
  changeMonthlyPlanAmount: vi.fn(),
  createClientPaymentRequest: vi.fn(),
  createClientSubscriptionRequest: vi.fn(),
}));
vi.mock("@/app/admin/work-item-actions", () => ({
  addWorkItemForClient: vi.fn(),
  previewClientWorkItemImport: vi.fn(),
  importClientWorkItems: vi.fn(),
  updateWorkItemStatus: vi.fn(),
  updateWorkItem: vi.fn(),
  deleteWorkItem: vi.fn(),
}));
vi.mock("@/app/admin/project-actions", () => ({
  addProjectForClient: vi.fn(),
}));
vi.mock("@/lib/services/admin-client-service", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@/lib/services/admin-client-service")
  >()),
  getAdminClientService: () => adminClients,
}));

const ada: User = {
  id: "ada-uid",
  email: "ada@example.com",
  displayName: "Ada Lovelace",
  role: "client",
  stripeCustomerId: "cus_ada",
  createdAt: new Date("2026-11-01T12:00:00.000Z"),
};

const renderPage = async (uid = "ada-uid") =>
  render(
    await AdminClientPage({
      params: Promise.resolve({ uid }),
      searchParams: Promise.resolve({}),
    }),
  );

beforeEach(() => {
  vi.clearAllMocks();
  requireAdmin.mockResolvedValue({ uid: "admin-uid", isAdmin: true });
  adminClients.getClientDetail.mockResolvedValue({
    client: ada,
    plans: [],
    payments: [],
    paymentRequests: [],
    subscriptionRequests: [],
    requests: [],
    workItems: [],
  });
});

describe("AdminClientPage", () => {
  it("lets only admins in, before reading the account", async () => {
    requireAdmin.mockRejectedValue(new Error("NEXT_HTTP_ERROR_FALLBACK;404"));

    await expect(renderPage()).rejects.toThrow("404");
    expect(requireAdmin).toHaveBeenCalledWith("/admin/clients/ada-uid");
    expect(adminClients.getClientDetail).not.toHaveBeenCalled();
  });

  it("shows the client with a way to set up a monthly plan", async () => {
    await renderPage();

    expect(
      screen.getByRole("heading", { level: 1, name: "Ada Lovelace" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Set up monthly plan" }),
    ).toBeVisible();
    expect(screen.getByText(/No monthly plan yet/)).toBeVisible();
    expect(screen.getByRole("link", { name: "All clients" })).toHaveAttribute(
      "href",
      "/admin/clients",
    );
  });

  it("lists the client's payment requests with a way to send one", async () => {
    adminClients.getClientDetail.mockResolvedValue({
      client: ada,
      plans: [],
      payments: [],
      paymentRequests: [aPaymentRequest({ uid: "ada-uid" })],
      subscriptionRequests: [],
      requests: [],
      workItems: [],
    });

    await renderPage();

    expect(
      screen.getByRole("heading", { name: "Payment requests" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Request payment" }),
    ).toBeVisible();
    expect(
      screen.getByText("Homepage design and 1 more service"),
    ).toBeVisible();
  });

  it("lists the plans the client was asked to start, with their status", async () => {
    adminClients.getClientDetail.mockResolvedValue({
      client: ada,
      plans: [],
      payments: [],
      paymentRequests: [],
      subscriptionRequests: [aSubscriptionRequest({ uid: "ada-uid" })],
      requests: [],
      workItems: [],
    });

    await renderPage();

    expect(
      screen.getByRole("heading", { name: "Plan requests" }),
    ).toBeVisible();
    expect(screen.getByText("Website care")).toBeVisible();
    expect(screen.getByText("Pending")).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Withdraw Website care" }),
    ).toBeVisible();
  });

  it("lists the client's work items with a way to add one", async () => {
    adminClients.getClientDetail.mockResolvedValue({
      client: ada,
      plans: [],
      payments: [],
      paymentRequests: [],
      subscriptionRequests: [],
      requests: [],
      workItems: [aWorkItem({ uid: "ada-uid" })],
    });

    await renderPage();

    expect(screen.getByRole("heading", { name: "Work items" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Add item" })).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Import a sheet" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Download CSV" })).toHaveAttribute(
      "href",
      "/admin/clients/ada-uid/work-items.csv",
    );
    const table = screen.getByRole("table", {
      name: "Work items for Ada Lovelace",
    });
    expect(table).toHaveTextContent("Home + Services");
    expect(
      within(table).getByRole("combobox", {
        name: "Status of Home + Services",
      }),
    ).toBeVisible();
  });

  it("lets the admin bill work items, badging those already billed", async () => {
    adminClients.getClientDetail.mockResolvedValue({
      client: ada,
      plans: [],
      payments: [],
      paymentRequests: [
        aPaymentRequest({ uid: "ada-uid", workItemIds: ["wi_billed"] }),
      ],
      subscriptionRequests: [],
      requests: [],
      workItems: [
        aWorkItem({ id: "wi_open", uid: "ada-uid", where: "Header" }),
        aWorkItem({ id: "wi_billed", uid: "ada-uid", where: "Footer" }),
      ],
    });

    await renderPage();

    const table = screen.getByRole("table", {
      name: "Work items for Ada Lovelace",
    });
    expect(
      within(table).getByRole("checkbox", { name: "Select Header to bill" }),
    ).toBeVisible();
    expect(
      within(table).queryByRole("checkbox", { name: "Select Footer to bill" }),
    ).not.toBeInTheDocument();
    expect(within(table).getByText("Awaiting payment")).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Bill selected (0)" }),
    ).toBeDisabled();
    expect(screen.getByText("Covers 1 change")).toBeVisible();
  });

  it("explains an empty work item list", async () => {
    await renderPage();

    expect(screen.getByText(/No work items yet/)).toBeVisible();
    expect(
      screen.queryByRole("link", { name: "Download CSV" }),
    ).not.toBeInTheDocument();
  });

  it("lists the client's projects with a way to add one", async () => {
    adminClients.getClientDetail.mockResolvedValue({
      client: ada,
      plans: [],
      payments: [],
      paymentRequests: [],
      subscriptionRequests: [],
      requests: [
        aProjectRequest({ uid: "ada-uid", company: "Analytical Engines" }),
      ],
      workItems: [],
    });
    const user = userEvent.setup();

    await renderPage();

    expect(
      screen.getByRole("heading", { name: "Project requests" }),
    ).toBeVisible();
    expect(
      screen.getByRole("row", { name: /Analytical Engines/ }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Add project" }));
    // The latest request's company starts the form.
    expect(
      within(
        screen.getByRole("dialog", { name: "Add a project" }),
      ).getByLabelText("Company"),
    ).toHaveValue("Analytical Engines");
  });

  it("explains an empty project list", async () => {
    await renderPage();

    expect(screen.getByText(/No projects yet/)).toBeVisible();
    expect(screen.getByRole("button", { name: "Add project" })).toBeVisible();
  });

  it("shows a 404 for an unknown client", async () => {
    adminClients.getClientDetail.mockRejectedValue(
      new ClientNotFoundError("nobody"),
    );

    await expect(renderPage("nobody")).rejects.toThrow("404");
  });

  it("shows a 404 for an id that can't be a document", async () => {
    await expect(renderPage("a/b")).rejects.toThrow("404");
    expect(adminClients.getClientDetail).not.toHaveBeenCalled();
  });
});
