// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AlreadySubscribedError,
  CancellationChoiceError,
  BillingProfileNotFoundError,
  createBillingService,
  isBillingTestMode,
  NoBillingAccountError,
  PlanEndedError,
  PlanNotFoundError,
  ReceiptNotFoundError,
  ReceiptUnavailableError,
} from "@/lib/services/billing-service";
import { AgreementUnsignedError } from "@/lib/services/agreement-errors";
import {
  PaymentRequestClosedError,
  PaymentRequestNotFoundError,
} from "@/lib/services/payment-request-errors";
import {
  CancellationNotReversibleError,
  ServiceChangedError,
} from "@/lib/stripe/errors";
import { ProjectRequestNotFoundError } from "@/lib/services/project-request-errors";
import {
  SubscriptionRequestClosedError,
  SubscriptionRequestNotFoundError,
} from "@/lib/services/subscription-request-errors";
import type {
  Invoice,
  Payment,
  PaymentRequest,
  ProjectRequest,
  Subscription,
  SubscriptionRequest,
  User,
} from "@/lib/types/models";
import { aSignature, anAgreement } from "@/tests/support/agreement-fixtures";

const profile: User = {
  id: "client-uid",
  email: "ada@example.com",
  displayName: "Ada Lovelace",
  role: "client",
  stripeCustomerId: null,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
};

const subscription = (overrides: Partial<Subscription> = {}): Subscription => ({
  id: "sub_1",
  uid: "client-uid",
  stripeSubscriptionId: "sub_1",
  plan: "care_pro",
  status: "active",
  currentPeriodEnd: new Date("2026-12-01T00:00:00.000Z"),
  lastEventAt: new Date("2026-11-01T00:00:00.000Z"),
  ...overrides,
});

const guestRequest: ProjectRequest = {
  id: "request-1",
  uid: null,
  name: "Grace Hopper",
  email: "grace@example.com",
  company: "Navy",
  problem: "We need a new booking site.",
  services: ["web-app"],
  budget: "10k-25k",
  timeline: "1-3-months",
  status: "quoted",
  createdAt: new Date("2026-10-01T00:00:00.000Z"),
};

const invoice: Invoice = {
  id: "in_1",
  number: "ARTEMIS-0001",
  status: "paid",
  total: 8560,
  currency: "usd",
  createdAt: new Date("2026-11-01T00:00:00.000Z"),
  pdfUrl: "https://pay.stripe.com/invoice/in_1/pdf",
  payUrl: null,
};

const checkoutLink = { id: "cs_1", url: "https://checkout.stripe.com/c/cs_1" };
const embeddedCheckout = { id: "cs_1", clientSecret: "cs_1_secret" };

const now = new Date("2026-11-01T12:00:00.000Z");

const urls = {
  checkoutSuccess: "https://studio.test/portal/billing?checkout=success",
  checkoutCancel: "https://studio.test/portal/billing?checkout=canceled",
  portalReturn: "https://studio.test/portal/billing",
  guestCheckoutReturn: "https://studio.test/",
  subscriptionRequestReturn:
    "https://studio.test/portal/billing?checkout=success&session_id={CHECKOUT_SESSION_ID}",
  paymentRequestReturn: (id: string) =>
    `https://studio.test/portal/payments/${id}?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
};

const paymentRequest: PaymentRequest = {
  id: "pr_1",
  uid: "client-uid",
  items: [
    { description: "Homepage design", amount: 120000 },
    { description: "Booking integration", amount: 80000 },
  ],
  amount: 200000,
  currency: "usd",
  status: "open",
  createdAt: new Date("2026-10-30T00:00:00.000Z"),
  source: "stripe",
};

const subscriptionRequest: SubscriptionRequest = {
  id: "sr_1",
  uid: "client-uid",
  planName: "Website care",
  monthlyAmount: 4900,
  currency: "usd",
  status: "open",
  createdAt: new Date("2026-10-30T00:00:00.000Z"),
  source: "stripe",
};

const setup = ({
  user = profile,
  subscriptions = [],
  projectRequest = guestRequest,
  payments = [],
  paymentRequests = [paymentRequest],
  subscriptionRequests = [subscriptionRequest],
  isSigningOpen = false,
}: {
  user?: User | null;
  subscriptions?: Subscription[];
  projectRequest?: ProjectRequest | null;
  payments?: Payment[];
  paymentRequests?: PaymentRequest[];
  subscriptionRequests?: SubscriptionRequest[];
  isSigningOpen?: boolean;
} = {}) => {
  const stripe = {
    createCustomer: vi.fn().mockResolvedValue("cus_new"),
    createRequestCustomer: vi.fn().mockResolvedValue("cus_guest"),
    createSubscriptionCheckout: vi.fn().mockResolvedValue(embeddedCheckout),
    createPaymentRequestCheckout: vi.fn().mockResolvedValue(embeddedCheckout),
    createPaymentCheckout: vi.fn().mockResolvedValue(checkoutLink),
    createMonthlyPlanCheckout: vi.fn().mockResolvedValue(checkoutLink),
    createSubscriptionRequestCheckout: vi
      .fn()
      .mockResolvedValue(embeddedCheckout),
    changeMonthlyPlanAmount: vi.fn().mockResolvedValue(undefined),
    setAutoPay: vi.fn().mockResolvedValue(undefined),
    cancelAtPeriodEnd: vi.fn().mockResolvedValue(undefined),
    switchToHosting: vi.fn().mockResolvedValue(undefined),
    undoCancellation: vi.fn().mockResolvedValue(undefined),
    hasPaymentMethod: vi.fn().mockResolvedValue(true),
    listInvoices: vi
      .fn()
      .mockResolvedValue({ invoices: [invoice], hasOlderInvoices: false }),
    createPortalSession: vi
      .fn()
      .mockResolvedValue("https://billing.stripe.com/p/1"),
    findReceiptUrl: vi
      .fn()
      .mockResolvedValue("https://pay.stripe.com/receipts/ch_1"),
    findCompletedCheckout: vi
      .fn()
      .mockResolvedValue({ subscriptionRequestId: "sr_1" }),
  };
  const users = {
    findById: vi.fn().mockResolvedValue(user ?? undefined),
    setStripeCustomerId: vi.fn().mockResolvedValue(undefined),
  };
  const subscriptionsRepository = {
    listByUid: vi.fn().mockResolvedValue(subscriptions),
    findById: vi.fn(async (id: string) =>
      subscriptions.find((stored) => stored.id === id),
    ),
  };
  const projectRequests = {
    findById: vi.fn().mockResolvedValue(projectRequest ?? undefined),
    setStripeCustomerId: vi.fn().mockResolvedValue(undefined),
  };
  const storedPayments = new Map(payments.map((p) => [p.id, p]));
  const paymentsRepository = {
    findById: vi.fn(async (id: string) => storedPayments.get(id)),
    listByPaymentRequestId: vi.fn(async (paymentRequestId: string) =>
      [...storedPayments.values()].filter(
        (stored) => stored.paymentRequestId === paymentRequestId,
      ),
    ),
    replaceIf: vi.fn(
      async (
        payment: Payment,
        shouldReplace: (stored: Payment | undefined) => boolean,
      ) => {
        if (!shouldReplace(storedPayments.get(payment.id))) return false;
        storedPayments.set(payment.id, payment);
        return true;
      },
    ),
  };
  const service = createBillingService({
    isSigningOpen: async () => isSigningOpen,
    stripe,
    users,
    subscriptions: subscriptionsRepository,
    projectRequests,
    payments: paymentsRepository,
    paymentRequests: {
      findById: vi.fn(async (id: string) =>
        paymentRequests.find((request) => request.id === id),
      ),
    },
    subscriptionRequests: {
      findById: vi.fn(async (id: string) =>
        subscriptionRequests.find((request) => request.id === id),
      ),
    },
    urls,
    now: () => now,
  });
  return { service, stripe, users, projectRequests, storedPayments };
};

let context: ReturnType<typeof setup>;

beforeEach(() => {
  context = setup();
});

describe("startPlanCheckout", () => {
  it("creates a Stripe customer on first checkout and saves its id", async () => {
    const checkout = await context.service.startPlanCheckout({
      uid: "client-uid",
      plan: "care_pro",
    });

    expect(checkout).toEqual(embeddedCheckout);
    expect(context.stripe.createCustomer).toHaveBeenCalledWith({
      uid: "client-uid",
      email: "ada@example.com",
      name: "Ada Lovelace",
    });
    expect(context.users.setStripeCustomerId).toHaveBeenCalledWith(
      "client-uid",
      "cus_new",
    );
    expect(context.stripe.createSubscriptionCheckout).toHaveBeenCalledWith({
      customerId: "cus_new",
      uid: "client-uid",
      plan: "care_pro",
      purchaseNumber: 1,
      returnUrl: urls.checkoutSuccess,
    });
  });

  it("reuses the customer a returning client already has", async () => {
    context = setup({ user: { ...profile, stripeCustomerId: "cus_old" } });

    await context.service.startPlanCheckout({
      uid: "client-uid",
      plan: "care_essential",
    });

    expect(context.stripe.createCustomer).not.toHaveBeenCalled();
    expect(context.users.setStripeCustomerId).not.toHaveBeenCalled();
    expect(context.stripe.createSubscriptionCheckout).toHaveBeenCalledWith(
      expect.objectContaining({ customerId: "cus_old" }),
    );
  });

  it("refuses a second subscription to a plan the client already has", async () => {
    context = setup({ subscriptions: [subscription({ status: "past_due" })] });

    await expect(
      context.service.startPlanCheckout({
        uid: "client-uid",
        plan: "care_pro",
      }),
    ).rejects.toThrow(AlreadySubscribedError);
    expect(context.stripe.createSubscriptionCheckout).not.toHaveBeenCalled();
  });

  it("allows a plan again once the earlier subscription has ended", async () => {
    context = setup({ subscriptions: [subscription({ status: "canceled" })] });

    await expect(
      context.service.startPlanCheckout({
        uid: "client-uid",
        plan: "care_pro",
      }),
    ).resolves.toEqual(embeddedCheckout);
    // A new purchase number, so Stripe can't replay the earlier Checkout.
    expect(context.stripe.createSubscriptionCheckout).toHaveBeenCalledWith(
      expect.objectContaining({ purchaseNumber: 2 }),
    );
  });

  it("allows a different plan alongside an existing one", async () => {
    context = setup({ subscriptions: [subscription({ plan: "care_pro" })] });

    await expect(
      context.service.startPlanCheckout({
        uid: "client-uid",
        plan: "ai_assistant",
      }),
    ).resolves.toEqual(embeddedCheckout);
  });

  it("fails clearly when the signed-in user has no profile", async () => {
    context = setup({ user: null });

    await expect(
      context.service.startPlanCheckout({
        uid: "client-uid",
        plan: "care_pro",
      }),
    ).rejects.toThrow(BillingProfileNotFoundError);
  });
});

describe("startPaymentRequestCheckout", () => {
  const start = { uid: "client-uid", paymentRequestId: "pr_1" };

  it("opens embedded Checkout for the services, billed to the client", async () => {
    const { service, stripe, users } = setup();

    await expect(service.startPaymentRequestCheckout(start)).resolves.toEqual(
      embeddedCheckout,
    );
    expect(users.setStripeCustomerId).toHaveBeenCalledWith(
      "client-uid",
      "cus_new",
    );
    expect(stripe.createPaymentRequestCheckout).toHaveBeenCalledWith({
      customerId: "cus_new",
      uid: "client-uid",
      paymentRequestId: "pr_1",
      failedSessionIds: [],
      description: "Homepage design and 1 more service",
      items: paymentRequest.items,
      returnUrl: urls.paymentRequestReturn("pr_1"),
    });
  });

  it("carries the project link and the failed attempts to Checkout", async () => {
    const { service, stripe } = setup({
      paymentRequests: [
        {
          ...paymentRequest,
          projectRequestId: "request-1",
          failedCheckoutSessionIds: ["cs_failed"],
        },
      ],
    });

    await service.startPaymentRequestCheckout(start);

    expect(stripe.createPaymentRequestCheckout).toHaveBeenCalledWith(
      expect.objectContaining({
        projectRequestId: "request-1",
        failedSessionIds: ["cs_failed"],
      }),
    );
  });

  it("hides another client's request", async () => {
    const { service, stripe } = setup();

    await expect(
      service.startPaymentRequestCheckout({ ...start, uid: "someone-else" }),
    ).rejects.toThrow(PaymentRequestNotFoundError);
    expect(stripe.createPaymentRequestCheckout).not.toHaveBeenCalled();
  });

  it("refuses an unknown request", async () => {
    const { service } = setup({ paymentRequests: [] });

    await expect(service.startPaymentRequestCheckout(start)).rejects.toThrow(
      PaymentRequestNotFoundError,
    );
  });

  it.each(["processing", "paid", "canceled"] as const)(
    "refuses a %s request, so it is never paid twice",
    async (status) => {
      const { service, stripe } = setup({
        paymentRequests: [{ ...paymentRequest, status }],
      });

      await expect(service.startPaymentRequestCheckout(start)).rejects.toThrow(
        PaymentRequestClosedError,
      );
      expect(stripe.createPaymentRequestCheckout).not.toHaveBeenCalled();
    },
  );
});

describe("startSubscriptionRequestCheckout", () => {
  const start = {
    uid: "client-uid",
    subscriptionRequestId: "sr_1",
    autoPay: true,
  };

  it("opens embedded Checkout for the plan, billed to the client", async () => {
    const { service, stripe, users } = setup();

    await expect(
      service.startSubscriptionRequestCheckout(start),
    ).resolves.toEqual(embeddedCheckout);
    expect(users.setStripeCustomerId).toHaveBeenCalledWith(
      "client-uid",
      "cus_new",
    );
    expect(stripe.createSubscriptionRequestCheckout).toHaveBeenCalledWith({
      customerId: "cus_new",
      uid: "client-uid",
      subscriptionRequestId: "sr_1",
      failedSubscriptionIds: [],
      planName: "Website care",
      monthlyAmount: 4900,
      autoPay: true,
      // Stripe fills in the session id, so the page can tell which request
      // was just started.
      returnUrl: urls.subscriptionRequestReturn,
    });
  });

  it("passes on the client's choice to pay each month themselves", async () => {
    const { service, stripe } = setup();

    await service.startSubscriptionRequestCheckout({
      ...start,
      autoPay: false,
    });

    expect(stripe.createSubscriptionRequestCheckout).toHaveBeenCalledWith(
      expect.objectContaining({ autoPay: false }),
    );
  });

  it("carries the project link and the failed attempts to Checkout", async () => {
    const { service, stripe } = setup({
      subscriptionRequests: [
        {
          ...subscriptionRequest,
          projectRequestId: "request-1",
          failedSubscriptionIds: ["sub_failed"],
        },
      ],
    });

    await service.startSubscriptionRequestCheckout(start);

    expect(stripe.createSubscriptionRequestCheckout).toHaveBeenCalledWith(
      expect.objectContaining({
        projectRequestId: "request-1",
        failedSubscriptionIds: ["sub_failed"],
      }),
    );
  });

  it("hides another client's request", async () => {
    const { service, stripe } = setup();

    await expect(
      service.startSubscriptionRequestCheckout({
        ...start,
        uid: "someone-else",
      }),
    ).rejects.toThrow(SubscriptionRequestNotFoundError);
    expect(stripe.createSubscriptionRequestCheckout).not.toHaveBeenCalled();
  });

  it("resumes a processing request, leaving duplicates to the gateway", async () => {
    const { service, stripe } = setup({
      subscriptionRequests: [
        {
          ...subscriptionRequest,
          status: "processing",
          subscriptionId: "sub_1",
        },
      ],
    });

    await expect(
      service.startSubscriptionRequestCheckout(start),
    ).resolves.toEqual(embeddedCheckout);
    expect(stripe.createSubscriptionRequestCheckout).toHaveBeenCalledOnce();
  });

  it.each(["paid", "canceled"] as const)(
    "refuses a %s request, so the plan never starts twice",
    async (status) => {
      const { service, stripe } = setup({
        subscriptionRequests: [{ ...subscriptionRequest, status }],
      });

      await expect(
        service.startSubscriptionRequestCheckout(start),
      ).rejects.toThrow(SubscriptionRequestClosedError);
      expect(stripe.createSubscriptionRequestCheckout).not.toHaveBeenCalled();
    },
  );
});

describe("createRequestPaymentLink", () => {
  const designLine = {
    description: "Discovery & UI/UX Design (50% deposit)",
    amount: 87500,
  } as const;
  const engineeringLine = {
    description: "Custom Engineering & Programming (50% deposit)",
    amount: 150000,
  } as const;
  const summary =
    "Discovery & UI/UX Design (50% deposit) + Custom Engineering & Programming (50% deposit)";
  const paymentLink = {
    projectRequestId: "request-1",
    lineItems: [designLine, engineeringLine],
  };

  it("bills a guest's request on a Stripe customer for the request email", async () => {
    const link = await context.service.createRequestPaymentLink(paymentLink);

    expect(link).toEqual(checkoutLink);
    expect(context.stripe.createRequestCustomer).toHaveBeenCalledWith({
      projectRequestId: "request-1",
      email: "grace@example.com",
      name: "Grace Hopper",
    });
    expect(context.projectRequests.setStripeCustomerId).toHaveBeenCalledWith(
      "request-1",
      "cus_guest",
    );
    expect(context.stripe.createPaymentCheckout).toHaveBeenCalledWith({
      customerId: "cus_guest",
      uid: null,
      projectRequestId: "request-1",
      description: summary,
      lineItems: [designLine, engineeringLine],
      // A guest has no portal to return to.
      successUrl: urls.guestCheckoutReturn,
      cancelUrl: urls.guestCheckoutReturn,
    });
  });

  it("records the link as a pending payment for the lines' total", async () => {
    await context.service.createRequestPaymentLink(paymentLink);

    expect(context.storedPayments.get("cs_1")).toEqual({
      id: "cs_1",
      uid: null,
      projectRequestId: "request-1",
      checkoutSessionId: "cs_1",
      invoiceId: null,
      paymentIntentId: null,
      amount: 237500,
      currency: "usd",
      description: summary,
      status: "pending",
      createdAt: now,
      source: "stripe",
    });
  });

  it("never overwrites a payment the webhook already settled", async () => {
    const settled: Payment = {
      id: "cs_1",
      uid: null,
      projectRequestId: "request-1",
      checkoutSessionId: "cs_1",
      invoiceId: null,
      paymentIntentId: "pi_1",
      amount: 237500,
      currency: "usd",
      description: "Project deposit (50%)",
      status: "paid",
      createdAt: now,
      source: "stripe",
    };
    context = setup({ payments: [settled] });

    await context.service.createRequestPaymentLink(paymentLink);

    expect(context.storedPayments.get("cs_1")).toEqual(settled);
  });

  it("shortens a long summary to what Stripe metadata holds", async () => {
    const longLine = { ...designLine, description: "x".repeat(120) };

    await context.service.createRequestPaymentLink({
      projectRequestId: "request-1",
      lineItems: Array.from({ length: 8 }, () => longLine),
    });

    const description = context.storedPayments.get("cs_1")?.description ?? "";
    expect(description).toHaveLength(500);
    expect(description.endsWith("…")).toBe(true);
  });

  it("reuses the customer saved on the request for later links", async () => {
    context = setup({
      projectRequest: { ...guestRequest, stripeCustomerId: "cus_saved" },
    });

    await context.service.createRequestPaymentLink(paymentLink);

    expect(context.stripe.createRequestCustomer).not.toHaveBeenCalled();
    expect(context.stripe.createPaymentCheckout).toHaveBeenCalledWith(
      expect.objectContaining({ customerId: "cus_saved" }),
    );
  });

  it("bills a signed-in client's request on their own customer", async () => {
    context = setup({
      projectRequest: { ...guestRequest, uid: "client-uid" },
    });

    await context.service.createRequestPaymentLink(paymentLink);

    expect(context.stripe.createRequestCustomer).not.toHaveBeenCalled();
    expect(context.users.setStripeCustomerId).toHaveBeenCalledWith(
      "client-uid",
      "cus_new",
    );
    expect(context.stripe.createPaymentCheckout).toHaveBeenCalledWith(
      expect.objectContaining({
        customerId: "cus_new",
        uid: "client-uid",
        successUrl: urls.checkoutSuccess,
        cancelUrl: urls.checkoutCancel,
      }),
    );
    expect(context.storedPayments.get("cs_1")?.uid).toBe("client-uid");
  });

  it("refuses an unknown request before touching Stripe", async () => {
    context = setup({ projectRequest: null });

    await expect(
      context.service.createRequestPaymentLink(paymentLink),
    ).rejects.toThrow(ProjectRequestNotFoundError);
    expect(context.stripe.createPaymentCheckout).not.toHaveBeenCalled();
  });
});

describe("createRequestMonthlyPlanLink", () => {
  const monthlyPlan = {
    projectRequestId: "request-1",
    planName: "Website care",
    monthlyAmount: 8000,
  } as const;

  it("starts a guest's plan on the request's Stripe customer", async () => {
    const link =
      await context.service.createRequestMonthlyPlanLink(monthlyPlan);

    expect(link).toEqual(checkoutLink);
    expect(context.stripe.createMonthlyPlanCheckout).toHaveBeenCalledWith({
      customerId: "cus_guest",
      uid: null,
      projectRequestId: "request-1",
      planName: "Website care",
      monthlyAmount: 8000,
      successUrl: urls.guestCheckoutReturn,
      cancelUrl: urls.guestCheckoutReturn,
    });
  });

  it("starts a signed-in client's plan on their own customer", async () => {
    context = setup({
      projectRequest: { ...guestRequest, uid: "client-uid" },
    });

    await context.service.createRequestMonthlyPlanLink(monthlyPlan);

    expect(context.stripe.createMonthlyPlanCheckout).toHaveBeenCalledWith(
      expect.objectContaining({
        customerId: "cus_new",
        uid: "client-uid",
        successUrl: urls.checkoutSuccess,
        cancelUrl: urls.checkoutCancel,
      }),
    );
  });

  it("refuses an unknown request before touching Stripe", async () => {
    context = setup({ projectRequest: null });

    await expect(
      context.service.createRequestMonthlyPlanLink(monthlyPlan),
    ).rejects.toThrow(ProjectRequestNotFoundError);
    expect(context.stripe.createMonthlyPlanCheckout).not.toHaveBeenCalled();
  });
});

describe("changePlanAmount", () => {
  const customPlan = subscription({
    plan: "custom",
    name: "Website care",
    monthlyAmount: 8000,
  });
  const change = { subscriptionId: "sub_1", monthlyAmount: 9500 };

  it("changes the monthly amount of a running custom plan", async () => {
    context = setup({ subscriptions: [customPlan] });

    await context.service.changePlanAmount(change);

    expect(context.stripe.changeMonthlyPlanAmount).toHaveBeenCalledWith(change);
  });

  it("changes what one client pays for a catalog service", async () => {
    context = setup({ subscriptions: [subscription({ plan: "care_pro" })] });

    await context.service.changePlanAmount(change);

    expect(context.stripe.changeMonthlyPlanAmount).toHaveBeenCalledWith(change);
  });

  it("refuses an unknown plan", async () => {
    await expect(
      context.service.changePlanAmount({
        ...change,
        subscriptionId: "sub_missing",
      }),
    ).rejects.toThrow(PlanNotFoundError);
    expect(context.stripe.changeMonthlyPlanAmount).not.toHaveBeenCalled();
  });

  it("refuses a plan that has ended", async () => {
    context = setup({
      subscriptions: [{ ...customPlan, status: "canceled" }],
    });

    await expect(context.service.changePlanAmount(change)).rejects.toThrow(
      PlanEndedError,
    );
    expect(context.stripe.changeMonthlyPlanAmount).not.toHaveBeenCalled();
  });
});

describe("setPlanAutoPay", () => {
  const change = { uid: "client-uid", subscriptionId: "sub_1", autoPay: false };

  it("turns auto pay off on the client's running plan", async () => {
    context = setup({ subscriptions: [subscription()] });

    await context.service.setPlanAutoPay(change);

    expect(context.stripe.setAutoPay).toHaveBeenCalledWith({
      subscriptionId: "sub_1",
      autoPay: false,
    });
  });

  it("hides another client's plan and an unknown one", async () => {
    context = setup({ subscriptions: [subscription({ uid: "someone-else" })] });

    await expect(context.service.setPlanAutoPay(change)).rejects.toThrow(
      PlanNotFoundError,
    );
    await expect(
      context.service.setPlanAutoPay({
        ...change,
        subscriptionId: "sub_missing",
      }),
    ).rejects.toThrow(PlanNotFoundError);
    expect(context.stripe.setAutoPay).not.toHaveBeenCalled();
  });

  it("refuses a plan that has ended", async () => {
    context = setup({ subscriptions: [subscription({ status: "canceled" })] });

    await expect(context.service.setPlanAutoPay(change)).rejects.toThrow(
      PlanEndedError,
    );
    expect(context.stripe.setAutoPay).not.toHaveBeenCalled();
  });
});

describe("cancelPlan", () => {
  const cancellation = {
    uid: "client-uid",
    subscriptionId: "sub_1",
    choice: "end",
    endsOn: new Date("2027-01-14T00:00:00.000Z"),
  } as const;

  it("asks Stripe to end the client's plan with the period they paid for", async () => {
    context = setup({ subscriptions: [subscription()] });

    await context.service.cancelPlan(cancellation);

    expect(context.stripe.cancelAtPeriodEnd).toHaveBeenCalledWith({
      subscriptionId: "sub_1",
      endsOn: cancellation.endsOn,
    });
  });

  it("hides another client's plan and an unknown one", async () => {
    context = setup({ subscriptions: [subscription({ uid: "someone-else" })] });

    await expect(context.service.cancelPlan(cancellation)).rejects.toThrow(
      PlanNotFoundError,
    );
    await expect(
      context.service.cancelPlan({
        ...cancellation,
        subscriptionId: "sub_missing",
      }),
    ).rejects.toThrow(PlanNotFoundError);
    expect(context.stripe.cancelAtPeriodEnd).not.toHaveBeenCalled();
  });

  it("refuses a plan that has ended", async () => {
    context = setup({ subscriptions: [subscription({ status: "canceled" })] });

    await expect(context.service.cancelPlan(cancellation)).rejects.toThrow(
      PlanEndedError,
    );
    expect(context.stripe.cancelAtPeriodEnd).not.toHaveBeenCalled();
  });

  it("moves Care Pro to hosting when the client keeps their website", async () => {
    context = setup({ subscriptions: [subscription({ plan: "care_pro" })] });

    await context.service.cancelPlan({
      ...cancellation,
      choice: "keep_hosting",
    });

    expect(context.stripe.switchToHosting).toHaveBeenCalledWith({
      subscriptionId: "sub_1",
      endsOn: cancellation.endsOn,
    });
    expect(context.stripe.cancelAtPeriodEnd).not.toHaveBeenCalled();
  });

  it("asks for a fresh page when another plan seems to host the website", async () => {
    context = setup({
      subscriptions: [
        subscription({ plan: "care_pro" }),
        subscription({ id: "sub_hosting", plan: "website_hosting" }),
      ],
    });

    await expect(
      context.service.cancelPlan({ ...cancellation, choice: "keep_hosting" }),
    ).rejects.toThrow(ServiceChangedError);

    expect(context.stripe.switchToHosting).not.toHaveBeenCalled();
    expect(context.stripe.cancelAtPeriodEnd).not.toHaveBeenCalled();
  });

  it.each([
    ["pause_ads", "pause"],
    ["leave_ads_running", "run"],
  ] as const)("passes on the ads choice %s", async (choice, adsAfterEnd) => {
    context = setup({
      subscriptions: [subscription({ plan: "ads_management" })],
    });

    await context.service.cancelPlan({ ...cancellation, choice });

    expect(context.stripe.cancelAtPeriodEnd).toHaveBeenCalledWith({
      subscriptionId: "sub_1",
      endsOn: cancellation.endsOn,
      adsAfterEnd,
    });
  });

  it.each([
    ["website_hosting", "keep_hosting"],
    ["ads_management", "end"],
    ["care_pro", "pause_ads"],
  ] as const)("refuses %s canceled with %s", async (plan, choice) => {
    context = setup({ subscriptions: [subscription({ plan })] });

    await expect(
      context.service.cancelPlan({ ...cancellation, choice }),
    ).rejects.toThrow(CancellationChoiceError);
    expect(context.stripe.cancelAtPeriodEnd).not.toHaveBeenCalled();
  });
});

describe("undoCancellation", () => {
  it("asks Stripe to keep the client's own plan", async () => {
    context = setup({ subscriptions: [subscription()] });

    await context.service.undoCancellation({
      uid: "client-uid",
      subscriptionId: "sub_1",
    });

    expect(context.stripe.undoCancellation).toHaveBeenCalledWith("sub_1");
  });

  it("hides another client's plan", async () => {
    context = setup({ subscriptions: [subscription({ uid: "someone-else" })] });

    await expect(
      context.service.undoCancellation({
        uid: "client-uid",
        subscriptionId: "sub_1",
      }),
    ).rejects.toThrow(PlanNotFoundError);
    expect(context.stripe.undoCancellation).not.toHaveBeenCalled();
  });
});

describe("undoCancellation on a fixed term", () => {
  it("refuses to lift the term's end", async () => {
    context = setup({
      subscriptions: [subscription({ plan: "website_monthly" })],
    });

    await expect(
      context.service.undoCancellation({
        uid: "client-uid",
        subscriptionId: "sub_1",
      }),
    ).rejects.toThrow(CancellationNotReversibleError);
    expect(context.stripe.undoCancellation).not.toHaveBeenCalled();
  });
});

describe("findReturnedCheckout", () => {
  const returned = { uid: "client-uid", sessionId: "cs_done" };

  it("asks Stripe which request the client's Checkout was for", async () => {
    context = setup({ user: { ...profile, stripeCustomerId: "cus_1" } });

    await expect(
      context.service.findReturnedCheckout(returned),
    ).resolves.toEqual({ subscriptionRequestId: "sr_1" });
    expect(context.stripe.findCompletedCheckout).toHaveBeenCalledWith({
      sessionId: "cs_done",
      customerId: "cus_1",
    });
  });

  it("finds nothing for a client with no Stripe customer", async () => {
    context = setup({ user: { ...profile, stripeCustomerId: null } });

    await expect(
      context.service.findReturnedCheckout(returned),
    ).resolves.toBeNull();
    expect(context.stripe.findCompletedCheckout).not.toHaveBeenCalled();
  });
});

describe("findReceiptUrl", () => {
  const paidPayment: Payment = {
    id: "cs_1",
    uid: "client-uid",
    checkoutSessionId: "cs_1",
    invoiceId: null,
    paymentIntentId: "pi_1",
    amount: 200000,
    currency: "usd",
    description: "Homepage design",
    status: "paid",
    createdAt: new Date("2026-11-01T00:00:00.000Z"),
    source: "stripe",
  };

  it("returns the receipt of the client's paid payment", async () => {
    context = setup({ payments: [paidPayment] });

    await expect(
      context.service.findReceiptUrl({ uid: "client-uid", paymentId: "cs_1" }),
    ).resolves.toBe("https://pay.stripe.com/receipts/ch_1");
    expect(context.stripe.findReceiptUrl).toHaveBeenCalledWith({
      paymentIntentId: "pi_1",
      invoiceId: null,
    });
  });

  it("finds the paid payment behind a payment request", async () => {
    context = setup({
      payments: [
        {
          ...paidPayment,
          id: "cs_failed",
          paymentRequestId: "pr_1",
          status: "failed",
        },
        { ...paidPayment, paymentRequestId: "pr_1" },
      ],
    });

    await context.service.findReceiptUrl({
      uid: "client-uid",
      paymentId: "pr_1",
    });

    expect(context.stripe.findReceiptUrl).toHaveBeenCalledWith({
      paymentIntentId: "pi_1",
      invoiceId: null,
    });
  });

  it("asks to try again while a paid request's payment is still settling", async () => {
    context = setup({
      payments: [
        { ...paidPayment, paymentRequestId: "pr_1", status: "pending" },
      ],
    });

    await expect(
      context.service.findReceiptUrl({ uid: "client-uid", paymentId: "pr_1" }),
    ).rejects.toThrow(ReceiptUnavailableError);
  });

  it("hides another client's payment", async () => {
    context = setup({ payments: [{ ...paidPayment, uid: "someone-else" }] });

    await expect(
      context.service.findReceiptUrl({ uid: "client-uid", paymentId: "cs_1" }),
    ).rejects.toThrow(ReceiptNotFoundError);
    expect(context.stripe.findReceiptUrl).not.toHaveBeenCalled();
  });

  it("has no receipt for a payment that hasn't gone through", async () => {
    context = setup({ payments: [{ ...paidPayment, status: "pending" }] });

    await expect(
      context.service.findReceiptUrl({ uid: "client-uid", paymentId: "cs_1" }),
    ).rejects.toThrow(ReceiptUnavailableError);
    expect(context.stripe.findReceiptUrl).not.toHaveBeenCalled();
  });

  it("has no receipt for a payment the studio recorded", async () => {
    context = setup({
      payments: [
        {
          ...paidPayment,
          id: "pay_manual",
          checkoutSessionId: null,
          paymentIntentId: null,
          source: "manual",
        },
      ],
    });

    await expect(
      context.service.findReceiptUrl({
        uid: "client-uid",
        paymentId: "pay_manual",
      }),
    ).rejects.toThrow(ReceiptUnavailableError);
    expect(context.stripe.findReceiptUrl).not.toHaveBeenCalled();
  });

  it("reads Stripe's receipt for a recorded payment linked to Stripe", async () => {
    context = setup({
      payments: [
        {
          ...paidPayment,
          id: "in_old",
          checkoutSessionId: null,
          paymentIntentId: null,
          invoiceId: "in_old",
          source: "manual",
          stripeReference: "in_old",
        },
      ],
    });

    await expect(
      context.service.findReceiptUrl({
        uid: "client-uid",
        paymentId: "in_old",
      }),
    ).resolves.toBe("https://pay.stripe.com/receipts/ch_1");
    expect(context.stripe.findReceiptUrl).toHaveBeenCalledWith({
      paymentIntentId: null,
      invoiceId: "in_old",
    });
  });

  it("reports a receipt Stripe doesn't have yet", async () => {
    context = setup({ payments: [paidPayment] });
    context.stripe.findReceiptUrl.mockResolvedValue(null);

    await expect(
      context.service.findReceiptUrl({ uid: "client-uid", paymentId: "cs_1" }),
    ).rejects.toThrow(ReceiptUnavailableError);
  });
});

describe("listInvoices", () => {
  it("lists the invoices on the client's Stripe customer", async () => {
    context = setup({ user: { ...profile, stripeCustomerId: "cus_old" } });

    expect(await context.service.listInvoices("client-uid")).toEqual({
      invoices: [invoice],
      hasOlderInvoices: false,
    });
    expect(context.stripe.listInvoices).toHaveBeenCalledWith("cus_old");
  });

  it("has nothing to list before the client's first payment", async () => {
    expect(await context.service.listInvoices("client-uid")).toEqual({
      invoices: [],
      hasOlderInvoices: false,
    });
    expect(context.stripe.listInvoices).not.toHaveBeenCalled();
  });
});

describe("createPaymentMethodSession", () => {
  it("opens the Customer Portal on the payment method form", async () => {
    context = setup({ user: { ...profile, stripeCustomerId: "cus_old" } });

    const url = await context.service.createPaymentMethodSession("client-uid");

    expect(url).toBe("https://billing.stripe.com/p/1");
    expect(context.stripe.createPortalSession).toHaveBeenCalledWith({
      customerId: "cus_old",
      returnUrl: urls.portalReturn,
      flow: "payment_method_update",
    });
  });

  it("sets up a Stripe customer so a never-billed client can add a card", async () => {
    await context.service.createPaymentMethodSession("client-uid");

    expect(context.users.setStripeCustomerId).toHaveBeenCalledWith(
      "client-uid",
      "cus_new",
    );
    expect(context.stripe.createPortalSession).toHaveBeenCalledWith({
      customerId: "cus_new",
      returnUrl: urls.portalReturn,
      flow: "payment_method_update",
    });
  });
});

describe("hasPaymentMethod", () => {
  it("asks Stripe whether the client's customer has a saved card", async () => {
    context = setup({ user: { ...profile, stripeCustomerId: "cus_old" } });

    expect(await context.service.hasPaymentMethod("client-uid")).toBe(true);
    expect(context.stripe.hasPaymentMethod).toHaveBeenCalledWith("cus_old");
  });

  it("has none before the client's first payment", async () => {
    expect(await context.service.hasPaymentMethod("client-uid")).toBe(false);
    expect(context.stripe.hasPaymentMethod).not.toHaveBeenCalled();
  });
});

describe("createPortalSession", () => {
  it("opens the Customer Portal for a client with a Stripe customer", async () => {
    context = setup({ user: { ...profile, stripeCustomerId: "cus_old" } });

    const url = await context.service.createPortalSession("client-uid");

    expect(url).toBe("https://billing.stripe.com/p/1");
    expect(context.stripe.createPortalSession).toHaveBeenCalledWith({
      customerId: "cus_old",
      returnUrl: urls.portalReturn,
    });
  });

  it("refuses when the client has never been billed", async () => {
    await expect(
      context.service.createPortalSession("client-uid"),
    ).rejects.toThrow(NoBillingAccountError);
    expect(context.stripe.createCustomer).not.toHaveBeenCalled();
  });
});

describe("isBillingTestMode", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("is true while Stripe runs on a test key", () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_portal");

    expect(isBillingTestMode()).toBe(true);
  });

  it("is false on a live key or with no key", () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_portal");
    expect(isBillingTestMode()).toBe(false);

    vi.stubEnv("STRIPE_SECRET_KEY", "");
    expect(isBillingTestMode()).toBe(false);
  });
});

describe("a project with an agreement", () => {
  const payFor = async (options: Parameters<typeof setup>[0]) => {
    const { service, stripe } = setup({
      paymentRequests: [{ ...paymentRequest, projectRequestId: "request-1" }],
      subscriptionRequests: [
        { ...subscriptionRequest, projectRequestId: "request-1" },
      ],
      ...options,
    });
    const outcomes = await Promise.allSettled([
      service.startPaymentRequestCheckout({
        uid: "client-uid",
        paymentRequestId: "pr_1",
      }),
      service.startSubscriptionRequestCheckout({
        uid: "client-uid",
        subscriptionRequestId: "sr_1",
        autoPay: true,
      }),
    ]);
    return { outcomes, stripe };
  };

  it("takes no payment or plan before it is signed", async () => {
    const { outcomes, stripe } = await payFor({
      isSigningOpen: true,
      projectRequest: { ...guestRequest, agreement: anAgreement() },
    });

    for (const outcome of outcomes) {
      expect(outcome).toMatchObject({
        status: "rejected",
        reason: expect.any(AgreementUnsignedError),
      });
    }
    expect(stripe.createPaymentRequestCheckout).not.toHaveBeenCalled();
    expect(stripe.createSubscriptionRequestCheckout).not.toHaveBeenCalled();
  });

  it.each([
    [
      "it is signed",
      {
        isSigningOpen: true,
        projectRequest: {
          ...guestRequest,
          agreement: anAgreement({ signature: aSignature() }),
        },
      },
    ],
    [
      "clients can't sign online yet",
      {
        isSigningOpen: false,
        projectRequest: { ...guestRequest, agreement: anAgreement() },
      },
    ],
    [
      "the project never had one",
      { isSigningOpen: true, projectRequest: guestRequest },
    ],
  ])("is paid for as usual when %s", async (_case, options) => {
    const { outcomes } = await payFor(options);

    expect(outcomes.map(({ status }) => status)).toEqual([
      "fulfilled",
      "fulfilled",
    ]);
  });
});
