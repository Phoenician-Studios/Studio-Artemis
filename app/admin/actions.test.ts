// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  PaymentRequestClosedError,
  PaymentRequestNotFoundError,
  ProjectRequestWithoutAccountError,
  WorkItemAlreadyBilledError,
  WorkItemOfAnotherClientError,
} from "@/lib/services/payment-request-errors";
import { ProjectRequestNotFoundError } from "@/lib/services/project-request-errors";
import {
  ProjectOfAnotherClientError,
  RequestCheckoutStartedError,
  RequestCheckoutUnknownError,
  StripePlanProjectLockedError,
  StripeRequestReadOnlyError,
} from "@/lib/services/request-edit-errors";
import { WorkItemNotFoundError } from "@/lib/services/work-item-errors";
import {
  SubscriptionRequestClosedError,
  SubscriptionRequestNotFoundError,
} from "@/lib/services/subscription-request-errors";
import {
  cancelPaymentRequest,
  cancelSubscriptionRequest,
  changeMonthlyPlanAmount,
  changeRequestStatus,
  createClientPaymentRequest,
  createClientSubscriptionRequest,
  createMonthlyPlanLink,
  createPaymentLink,
  createProjectPaymentRequest,
  createProjectSubscriptionRequest,
  updatePaymentRequest,
  updateSubscriptionRequest,
} from "./actions";

const adminRequests = vi.hoisted(() => ({ changeStatus: vi.fn() }));
const billing = vi.hoisted(() => ({
  createRequestPaymentLink: vi.fn(),
  createRequestMonthlyPlanLink: vi.fn(),
  changeCustomPlanAmount: vi.fn(),
}));
const paymentRequests = vi.hoisted(() => ({
  createForClient: vi.fn(),
  createForProjectRequest: vi.fn(),
  update: vi.fn(),
  cancel: vi.fn(),
}));
const subscriptionRequests = vi.hoisted(() => ({
  createForClient: vi.fn(),
  createForProjectRequest: vi.fn(),
  update: vi.fn(),
  cancel: vi.fn(),
}));
const refresh = vi.hoisted(() => vi.fn());
const requireAdmin = vi.hoisted(() => vi.fn());

vi.mock("next/cache", () => ({ refresh }));
vi.mock("@/lib/auth/current-user", () => ({ requireAdmin }));
vi.mock("@/lib/services/admin-request-service", () => ({
  getAdminRequestService: () => adminRequests,
}));
vi.mock("@/lib/services/payment-request-service", () => ({
  getPaymentRequestService: () => paymentRequests,
}));
vi.mock("@/lib/services/subscription-request-service", () => ({
  getSubscriptionRequestService: () => subscriptionRequests,
}));
vi.mock("@/lib/absolute-url", () => ({
  absoluteUrl: (path: string) => `https://studio.test${path}`,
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
        description: "Discovery & UI/UX Design",
        amount: "875",
      },
      {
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
          description: "Discovery & UI/UX Design",
          amount: 87500,
        },
        {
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

describe("createClientSubscriptionRequest", () => {
  const form = { amount: "49", description: "Website care" };

  beforeEach(() => {
    subscriptionRequests.createForClient.mockResolvedValue({ id: "sr_1" });
  });

  it("stores the plan in cents and returns the client's billing page", async () => {
    expect(await createClientSubscriptionRequest("ada-uid", form)).toEqual({
      status: "success",
      url: "https://studio.test/portal/billing",
    });
    expect(subscriptionRequests.createForClient).toHaveBeenCalledWith({
      uid: "ada-uid",
      monthlyAmount: 4900,
      planName: "Website care",
    });
    expect(refresh).toHaveBeenCalled();
  });

  it("sets up a monthly service under its own name", async () => {
    await createClientSubscriptionRequest("ada-uid", {
      plan: "care_pro",
      amount: "79",
      description: "Something else",
    });

    expect(subscriptionRequests.createForClient).toHaveBeenCalledWith({
      uid: "ada-uid",
      plan: "care_pro",
      monthlyAmount: 7900,
      planName: "Care Pro",
    });
  });

  it("stops at the admin check for everyone else", async () => {
    requireAdmin.mockRejectedValue(new Error("NEXT_HTTP_ERROR_FALLBACK;404"));

    await expect(
      createClientSubscriptionRequest("ada-uid", form),
    ).rejects.toThrow("404");
    expect(subscriptionRequests.createForClient).not.toHaveBeenCalled();
  });

  it("asks for a plan name", async () => {
    const result = await createClientSubscriptionRequest("ada-uid", {
      ...form,
      description: "",
    });

    expect(result.status).toBe("error");
    expect(subscriptionRequests.createForClient).not.toHaveBeenCalled();
  });

  it("explains that the account is gone", async () => {
    subscriptionRequests.createForClient.mockRejectedValue(
      new BillingProfileNotFoundError("ada-uid"),
    );

    expect(await createClientSubscriptionRequest("ada-uid", form)).toEqual({
      status: "error",
      message: expect.stringMatching(/account no longer exists/),
    });
  });
});

describe("createProjectSubscriptionRequest", () => {
  const form = { amount: "49", description: "Website care" };

  it("links the request and bills its account", async () => {
    subscriptionRequests.createForProjectRequest.mockResolvedValue({
      id: "sr_2",
    });

    expect(await createProjectSubscriptionRequest("request-1", form)).toEqual({
      status: "success",
      url: "https://studio.test/portal/billing",
    });
    expect(subscriptionRequests.createForProjectRequest).toHaveBeenCalledWith({
      projectRequestId: "request-1",
      monthlyAmount: 4900,
      planName: "Website care",
    });
  });

  it("explains that a guest has no portal to pay from", async () => {
    subscriptionRequests.createForProjectRequest.mockRejectedValue(
      new ProjectRequestWithoutAccountError("request-1"),
    );

    expect(await createProjectSubscriptionRequest("request-1", form)).toEqual({
      status: "error",
      message: expect.stringMatching(/no account/),
    });
  });
});

describe("cancelSubscriptionRequest", () => {
  it("withdraws the request and refreshes the page", async () => {
    expect(await cancelSubscriptionRequest("sr_1")).toEqual({
      status: "success",
    });
    expect(subscriptionRequests.cancel).toHaveBeenCalledWith("sr_1");
    expect(refresh).toHaveBeenCalled();
  });

  it("explains that a started plan can't be withdrawn", async () => {
    subscriptionRequests.cancel.mockRejectedValue(
      new SubscriptionRequestClosedError("sr_1", "paid"),
    );

    expect(await cancelSubscriptionRequest("sr_1")).toEqual({
      status: "error",
      message: expect.stringMatching(/already started/),
    });
  });

  it("explains that the request is gone", async () => {
    subscriptionRequests.cancel.mockRejectedValue(
      new SubscriptionRequestNotFoundError("sr_1"),
    );

    expect(await cancelSubscriptionRequest("sr_1")).toEqual({
      status: "error",
      message: expect.stringMatching(/no longer exists/),
    });
  });

  it("rejects an id that isn't a document id", async () => {
    expect((await cancelSubscriptionRequest("a/b")).status).toBe("error");
    expect(subscriptionRequests.cancel).not.toHaveBeenCalled();
  });
});

describe("createClientPaymentRequest", () => {
  const form = {
    items: [
      { description: "Homepage design", amount: "1,200" },
      {
        description: "Booking integration",
        amount: "800",
      },
    ],
    note: " Due before kickoff. ",
  };

  beforeEach(() => {
    paymentRequests.createForClient.mockResolvedValue({ id: "pr_1" });
  });

  it("stores the itemised request in cents and returns its portal page", async () => {
    expect(await createClientPaymentRequest("ada-uid", form)).toEqual({
      status: "success",
      url: "https://studio.test/portal/payments/pr_1",
    });
    expect(paymentRequests.createForClient).toHaveBeenCalledWith({
      uid: "ada-uid",
      items: [
        { description: "Homepage design", amount: 120000 },
        {
          description: "Booking integration",
          amount: 80000,
        },
      ],
      note: "Due before kickoff.",
    });
    expect(refresh).toHaveBeenCalled();
  });

  it("stops at the admin check for everyone else", async () => {
    requireAdmin.mockRejectedValue(new Error("NEXT_HTTP_ERROR_FALLBACK;404"));

    await expect(createClientPaymentRequest("ada-uid", form)).rejects.toThrow(
      "404",
    );
    expect(paymentRequests.createForClient).not.toHaveBeenCalled();
  });

  it("rejects a form without a valid service", async () => {
    const result = await createClientPaymentRequest("ada-uid", {
      items: [{ description: "", amount: "1" }],
      note: "",
    });

    expect(result).toEqual({
      status: "error",
      message: "Describe the service.",
    });
    expect(paymentRequests.createForClient).not.toHaveBeenCalled();
  });

  it("rejects an id that isn't a document id", async () => {
    expect((await createClientPaymentRequest("a/b", form)).status).toBe(
      "error",
    );
  });

  it("explains that the client's account is gone", async () => {
    paymentRequests.createForClient.mockRejectedValue(
      new BillingProfileNotFoundError("ada-uid"),
    );

    expect(await createClientPaymentRequest("ada-uid", form)).toEqual({
      status: "error",
      message: expect.stringMatching(/account no longer exists/),
    });
  });
});

describe("createClientPaymentRequest with work items", () => {
  const form = {
    items: [{ description: "Feature: dark mode", amount: "300" }],
    note: "",
    workItemIds: ["wi_1", "wi_2"],
  };

  it("passes the billed work items to the service", async () => {
    paymentRequests.createForClient.mockResolvedValue({ id: "pr_1" });

    await createClientPaymentRequest("ada-uid", form);

    expect(paymentRequests.createForClient).toHaveBeenCalledWith(
      expect.objectContaining({ workItemIds: ["wi_1", "wi_2"] }),
    );
  });

  it.each([
    [new WorkItemNotFoundError("wi_1"), /no longer exists/],
    [new WorkItemOfAnotherClientError("wi_1", "ada-uid"), /another client/],
    [new WorkItemAlreadyBilledError("wi_1", "billed", "pr_9"), /awaiting/],
    [new WorkItemAlreadyBilledError("wi_1", "paid", "pr_9"), /already paid/],
  ])("explains why %s can't be billed", async (error, message) => {
    paymentRequests.createForClient.mockRejectedValue(error);

    expect(await createClientPaymentRequest("ada-uid", form)).toEqual({
      status: "error",
      message: expect.stringMatching(message),
    });
  });
});

describe("createProjectPaymentRequest", () => {
  const form = {
    items: [{ description: "Homepage design", amount: "1,200" }],
    note: "",
  };

  it("links the request and bills its account", async () => {
    paymentRequests.createForProjectRequest.mockResolvedValue({ id: "pr_2" });

    expect(await createProjectPaymentRequest("request-1", form)).toEqual({
      status: "success",
      url: "https://studio.test/portal/payments/pr_2",
    });
    expect(paymentRequests.createForProjectRequest).toHaveBeenCalledWith({
      projectRequestId: "request-1",
      items: [{ description: "Homepage design", amount: 120000 }],
    });
  });

  it("explains that a guest has no portal to pay from", async () => {
    paymentRequests.createForProjectRequest.mockRejectedValue(
      new ProjectRequestWithoutAccountError("request-1"),
    );

    expect(await createProjectPaymentRequest("request-1", form)).toEqual({
      status: "error",
      message: expect.stringMatching(/no account/),
    });
  });
});

describe("cancelPaymentRequest", () => {
  it("cancels the request and refreshes the page", async () => {
    expect(await cancelPaymentRequest("pr_1")).toEqual({ status: "success" });
    expect(paymentRequests.cancel).toHaveBeenCalledWith("pr_1");
    expect(refresh).toHaveBeenCalled();
  });

  it("explains that a paid request can't be canceled", async () => {
    paymentRequests.cancel.mockRejectedValue(
      new PaymentRequestClosedError("pr_1", "paid"),
    );

    expect(await cancelPaymentRequest("pr_1")).toEqual({
      status: "error",
      message: expect.stringMatching(/already paid/),
    });
  });

  it("explains that the request is gone", async () => {
    paymentRequests.cancel.mockRejectedValue(
      new PaymentRequestNotFoundError("pr_1"),
    );

    expect(await cancelPaymentRequest("pr_1")).toEqual({
      status: "error",
      message: expect.stringMatching(/no longer exists/),
    });
  });

  it("rejects an id that isn't a document id", async () => {
    expect((await cancelPaymentRequest("a/b")).status).toBe("error");
    expect(paymentRequests.cancel).not.toHaveBeenCalled();
  });
});

describe("request histories", () => {
  // A fixed past day, so the test never depends on today's date.
  const day = "2026-03-14";
  const midnight = new Date(`${day}T00:00:00.000Z`);

  it("passes a back-dated, already paid payment request to the service", async () => {
    paymentRequests.createForProjectRequest.mockResolvedValue({ id: "pr_1" });

    await createProjectPaymentRequest("request-1", {
      items: [{ description: "Homepage design", amount: "1,200" }],
      note: "",
      history: { date: day, status: "paid", currency: "eur" },
    });

    expect(paymentRequests.createForProjectRequest).toHaveBeenCalledWith({
      projectRequestId: "request-1",
      items: [{ description: "Homepage design", amount: 120000 }],
      note: undefined,
      history: { date: midnight, status: "paid", currency: "eur" },
    });
  });

  it("passes an ended plan's dates to the service", async () => {
    subscriptionRequests.createForClient.mockResolvedValue({ id: "sr_1" });

    await createClientSubscriptionRequest("ada-uid", {
      amount: "49",
      description: "Website care",
      history: {
        date: "2025-06-01",
        status: "canceled",
        currency: "usd",
        endedOn: day,
      },
    });

    expect(subscriptionRequests.createForClient).toHaveBeenCalledWith({
      uid: "ada-uid",
      monthlyAmount: 4900,
      planName: "Website care",
      history: {
        date: new Date("2025-06-01T00:00:00.000Z"),
        status: "canceled",
        currency: "usd",
        endedOn: midnight,
      },
    });
  });
});

describe("updatePaymentRequest", () => {
  const form = {
    note: " Paid by bank transfer ",
    projectRequestId: "request-1",
    items: [{ description: "Logo", amount: "500" }],
  };

  it("saves the parsed edit and refreshes the page", async () => {
    expect(await updatePaymentRequest("pr_1", form)).toEqual({
      status: "success",
    });
    expect(paymentRequests.update).toHaveBeenCalledWith("pr_1", {
      note: "Paid by bank transfer",
      projectRequestId: "request-1",
      items: [{ description: "Logo", amount: 50000 }],
    });
    expect(refresh).toHaveBeenCalled();
  });

  it("stops at the admin check for everyone else", async () => {
    requireAdmin.mockRejectedValue(new Error("NEXT_HTTP_ERROR_FALLBACK;404"));

    await expect(updatePaymentRequest("pr_1", form)).rejects.toThrow("404");
    expect(paymentRequests.update).not.toHaveBeenCalled();
  });

  it("refuses an id that can't be a request", async () => {
    expect(await updatePaymentRequest("a/b", form)).toEqual({
      status: "error",
      message: "That payment request isn't valid.",
    });
    expect(paymentRequests.update).not.toHaveBeenCalled();
  });

  it("shows the first problem with the form", async () => {
    const result = await updatePaymentRequest("pr_1", {
      ...form,
      items: [],
    });

    expect(result).toEqual({
      status: "error",
      message: "Add at least one service.",
    });
  });

  it.each([
    [new StripeRequestReadOnlyError("pr_1"), /only its note and project/],
    [new RequestCheckoutStartedError("pr_1"), /opened or finished paying/],
    [new RequestCheckoutUnknownError("pr_1"), /couldn't check Stripe/],
    [new ProjectOfAnotherClientError("request-1", "ada"), /another client/],
    [new PaymentRequestNotFoundError("pr_1"), /no longer exists/],
  ])("explains %s", async (error, message) => {
    paymentRequests.update.mockRejectedValue(error);

    expect(await updatePaymentRequest("pr_1", form)).toEqual({
      status: "error",
      message: expect.stringMatching(message),
    });
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("updateSubscriptionRequest", () => {
  it("saves the parsed edit and refreshes the page", async () => {
    expect(
      await updateSubscriptionRequest("sr_1", {
        projectRequestId: "__none__",
        amount: "99",
      }),
    ).toEqual({ status: "success" });
    expect(subscriptionRequests.update).toHaveBeenCalledWith("sr_1", {
      projectRequestId: null,
      amount: 9900,
    });
  });

  it("explains a plan request withdrawn in the meantime", async () => {
    subscriptionRequests.update.mockRejectedValue(
      new SubscriptionRequestNotFoundError("sr_1"),
    );

    expect(
      await updateSubscriptionRequest("sr_1", { projectRequestId: "__none__" }),
    ).toEqual({
      status: "error",
      message: "This plan request no longer exists.",
    });
  });

  it("explains that a Stripe plan keeps its project", async () => {
    subscriptionRequests.update.mockRejectedValue(
      new StripePlanProjectLockedError("sr_1"),
    );

    expect(
      await updateSubscriptionRequest("sr_1", { projectRequestId: "__none__" }),
    ).toEqual({
      status: "error",
      message:
        "This plan is billed through Stripe, so its project can't change.",
    });
  });
});
