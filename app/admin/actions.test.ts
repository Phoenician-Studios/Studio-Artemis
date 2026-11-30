// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TaxCollectionOffError } from "@/lib/stripe/errors";
import { ProjectRequestNotFoundError } from "@/lib/services/project-request-errors";
import {
  changeMonthlyPlanAmount,
  changeRequestStatus,
  createClientMonthlyPlanLink,
  createMonthlyPlanLink,
  createPaymentLink,
} from "./actions";

const adminRequests = vi.hoisted(() => ({ changeStatus: vi.fn() }));
const billing = vi.hoisted(() => ({
  createRequestPaymentLink: vi.fn(),
  createRequestMonthlyPlanLink: vi.fn(),
  changeCustomPlanAmount: vi.fn(),
  createClientMonthlyPlanLink: vi.fn(),
}));
const refresh = vi.hoisted(() => vi.fn());
const requireAdmin = vi.hoisted(() => vi.fn());

vi.mock("next/cache", () => ({ refresh }));
vi.mock("@/lib/auth/current-user", () => ({ requireAdmin }));
vi.mock("@/lib/services/admin-request-service", () => ({
  getAdminRequestService: () => adminRequests,
}));
vi.mock("@/lib/services/billing-service", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/services/billing-service")>()),
  getBillingService: () => billing,
}));

const {
  BillingProfileNotFoundError,
  CustomPlanEndedError,
  CustomPlanNotFoundError,
} = await import("@/lib/services/billing-service");

const admin = {
  uid: "admin-uid",
  email: "owner@example.com",
  name: "Owner",
  isAdmin: true,
};

beforeEach(() => {
  vi.clearAllMocks();
  requireAdmin.mockResolvedValue(admin);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("changeRequestStatus", () => {
  it("moves the request to the new status and refreshes the page", async () => {
    expect(await changeRequestStatus("request-1", "contacted")).toEqual({
      status: "success",
    });
    expect(adminRequests.changeStatus).toHaveBeenCalledWith(
      "request-1",
      "contacted",
    );
    expect(refresh).toHaveBeenCalled();
  });

  it("stops at the admin check for everyone else", async () => {
    requireAdmin.mockRejectedValue(new Error("NEXT_HTTP_ERROR_FALLBACK;404"));

    await expect(changeRequestStatus("request-1", "won")).rejects.toThrow(
      "404",
    );
    expect(adminRequests.changeStatus).not.toHaveBeenCalled();
  });

  it.each([
    ["request-1", "archived"],
    ["a/b", "won"],
    [42, "won"],
  ])("rejects the request %j with status %j", async (requestId, status) => {
    expect((await changeRequestStatus(requestId, status)).status).toBe("error");
    expect(adminRequests.changeStatus).not.toHaveBeenCalled();
  });

  it("explains that the request no longer exists", async () => {
    adminRequests.changeStatus.mockRejectedValue(
      new ProjectRequestNotFoundError("request-1"),
    );

    expect(await changeRequestStatus("request-1", "won")).toEqual({
      status: "error",
      message: expect.stringMatching(/no longer exists/),
    });
  });

  it("shows a generic message when saving fails", async () => {
    adminRequests.changeStatus.mockRejectedValue(new Error("UNAVAILABLE"));

    expect(await changeRequestStatus("request-1", "won")).toEqual({
      status: "error",
      message: expect.stringMatching(/try again/),
    });
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("createPaymentLink", () => {
  const form = {
    lineItems: [
      {
        category: "design",
        description: "Discovery & UI/UX Design",
        amount: "875",
      },
      {
        category: "programming",
        description: "Custom Engineering & Programming",
        amount: "1,500",
      },
    ],
  };

  it("creates a Checkout link for the request and returns its URL", async () => {
    billing.createRequestPaymentLink.mockResolvedValue({
      id: "cs_1",
      url: "https://checkout.stripe.com/c/pay/cs_1",
    });

    expect(await createPaymentLink("request-1", form)).toEqual({
      status: "success",
      url: "https://checkout.stripe.com/c/pay/cs_1",
    });
    expect(billing.createRequestPaymentLink).toHaveBeenCalledWith({
      projectRequestId: "request-1",
      lineItems: [
        {
          category: "design",
          description: "Discovery & UI/UX Design",
          amount: 87500,
        },
        {
          category: "programming",
          description: "Custom Engineering & Programming",
          amount: 150000,
        },
      ],
    });
    expect(refresh).toHaveBeenCalled();
  });

  it("stops at the admin check for everyone else", async () => {
    requireAdmin.mockRejectedValue(new Error("NEXT_HTTP_ERROR_FALLBACK;404"));

    await expect(createPaymentLink("request-1", form)).rejects.toThrow("404");
    expect(billing.createRequestPaymentLink).not.toHaveBeenCalled();
  });

  it("returns the first validation problem", async () => {
    const [first, second] = form.lineItems;
    expect(
      await createPaymentLink("request-1", {
        lineItems: [first, { ...second, amount: "0.10" }],
      }),
    ).toEqual({ status: "error", message: expect.stringMatching(/\$0\.50/) });
    expect(billing.createRequestPaymentLink).not.toHaveBeenCalled();
  });

  it("rejects an invalid request id", async () => {
    expect((await createPaymentLink("", form)).status).toBe("error");
  });

  it("explains that the request no longer exists", async () => {
    billing.createRequestPaymentLink.mockRejectedValue(
      new ProjectRequestNotFoundError("request-1"),
    );

    expect(await createPaymentLink("request-1", form)).toEqual({
      status: "error",
      message: expect.stringMatching(/no longer exists/),
    });
  });

  it("explains that a signed-in client's account is gone", async () => {
    billing.createRequestPaymentLink.mockRejectedValue(
      new BillingProfileNotFoundError("client-uid"),
    );

    expect(await createPaymentLink("request-1", form)).toEqual({
      status: "error",
      message: expect.stringMatching(/account no longer exists/),
    });
  });

  it("explains that a taxable transfer needs Stripe Tax on", async () => {
    billing.createRequestPaymentLink.mockRejectedValue(
      new TaxCollectionOffError(),
    );

    expect(await createPaymentLink("request-1", form)).toEqual({
      status: "error",
      message: expect.stringMatching(/Stripe Tax is off/),
    });
  });

  it("shows a generic message when the link can't be created", async () => {
    billing.createRequestPaymentLink.mockRejectedValue(new Error("ECONNRESET"));

    expect(await createPaymentLink("request-1", form)).toEqual({
      status: "error",
      message: expect.stringMatching(/couldn't create the link/),
    });
  });
});

describe("createMonthlyPlanLink", () => {
  const form = {
    category: "maintenance",
    amount: "80",
    description: "Website care",
  };

  it("creates a monthly plan Checkout for the request at the admin's price", async () => {
    billing.createRequestMonthlyPlanLink.mockResolvedValue({
      id: "cs_2",
      url: "https://checkout.stripe.com/c/pay/cs_2",
    });

    expect(await createMonthlyPlanLink("request-1", form)).toEqual({
      status: "success",
      url: "https://checkout.stripe.com/c/pay/cs_2",
    });
    expect(billing.createRequestMonthlyPlanLink).toHaveBeenCalledWith({
      projectRequestId: "request-1",
      monthlyAmount: 8000,
      planName: "Website care",
      category: "maintenance",
    });
  });

  it("stops at the admin check for everyone else", async () => {
    requireAdmin.mockRejectedValue(new Error("NEXT_HTTP_ERROR_FALLBACK;404"));

    await expect(createMonthlyPlanLink("request-1", form)).rejects.toThrow(
      "404",
    );
    expect(billing.createRequestMonthlyPlanLink).not.toHaveBeenCalled();
  });

  it("asks for a plan name", async () => {
    expect(
      await createMonthlyPlanLink("request-1", { ...form, description: " " }),
    ).toEqual({ status: "error", message: expect.stringMatching(/Name/) });
    expect(billing.createRequestMonthlyPlanLink).not.toHaveBeenCalled();
  });

  it("explains that the request no longer exists", async () => {
    billing.createRequestMonthlyPlanLink.mockRejectedValue(
      new ProjectRequestNotFoundError("request-1"),
    );

    expect(await createMonthlyPlanLink("request-1", form)).toEqual({
      status: "error",
      message: expect.stringMatching(/no longer exists/),
    });
  });
});

describe("changeMonthlyPlanAmount", () => {
  it("changes the plan's amount and refreshes the page", async () => {
    expect(await changeMonthlyPlanAmount("sub_1", { amount: "95" })).toEqual({
      status: "success",
    });
    expect(billing.changeCustomPlanAmount).toHaveBeenCalledWith({
      subscriptionId: "sub_1",
      monthlyAmount: 9500,
    });
    expect(refresh).toHaveBeenCalled();
  });

  it("stops at the admin check for everyone else", async () => {
    requireAdmin.mockRejectedValue(new Error("NEXT_HTTP_ERROR_FALLBACK;404"));

    await expect(
      changeMonthlyPlanAmount("sub_1", { amount: "95" }),
    ).rejects.toThrow("404");
    expect(billing.changeCustomPlanAmount).not.toHaveBeenCalled();
  });

  it("returns the amount's validation problem", async () => {
    expect(await changeMonthlyPlanAmount("sub_1", { amount: "0.10" })).toEqual({
      status: "error",
      message: expect.stringMatching(/\$0\.50/),
    });
  });

  it("rejects an invalid plan id", async () => {
    expect(
      (await changeMonthlyPlanAmount("a/b", { amount: "95" })).status,
    ).toBe("error");
    expect(billing.changeCustomPlanAmount).not.toHaveBeenCalled();
  });

  it.each([
    [new CustomPlanNotFoundError("sub_1"), /no longer exists/],
    [new CustomPlanEndedError("sub_1"), /has ended/],
    [new Error("ECONNRESET"), /couldn't change the amount/],
  ])("explains why the change failed (%s)", async (error, message) => {
    billing.changeCustomPlanAmount.mockRejectedValue(error);

    expect(await changeMonthlyPlanAmount("sub_1", { amount: "95" })).toEqual({
      status: "error",
      message: expect.stringMatching(message),
    });
  });
});

describe("createClientMonthlyPlanLink", () => {
  const form = {
    category: "hosting",
    amount: "80",
    description: "Website care",
  };

  it("starts a plan for the client's account at the admin's price", async () => {
    billing.createClientMonthlyPlanLink.mockResolvedValue({
      id: "cs_3",
      url: "https://checkout.stripe.com/c/pay/cs_3",
    });

    expect(await createClientMonthlyPlanLink("ada-uid", form)).toEqual({
      status: "success",
      url: "https://checkout.stripe.com/c/pay/cs_3",
    });
    expect(billing.createClientMonthlyPlanLink).toHaveBeenCalledWith({
      uid: "ada-uid",
      monthlyAmount: 8000,
      planName: "Website care",
      category: "hosting",
    });
  });

  it("stops at the admin check for everyone else", async () => {
    requireAdmin.mockRejectedValue(new Error("NEXT_HTTP_ERROR_FALLBACK;404"));

    await expect(createClientMonthlyPlanLink("ada-uid", form)).rejects.toThrow(
      "404",
    );
    expect(billing.createClientMonthlyPlanLink).not.toHaveBeenCalled();
  });

  it("explains that the account is gone", async () => {
    billing.createClientMonthlyPlanLink.mockRejectedValue(
      new BillingProfileNotFoundError("ada-uid"),
    );

    expect(await createClientMonthlyPlanLink("ada-uid", form)).toEqual({
      status: "error",
      message: expect.stringMatching(/account no longer exists/),
    });
  });
});
