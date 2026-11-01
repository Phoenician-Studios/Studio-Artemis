// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AlreadySubscribedError,
  BillingProfileNotFoundError,
  createBillingService,
  isBillingTestMode,
  NoBillingAccountError,
} from "@/lib/services/billing-service";
import type { Subscription, User } from "@/lib/types/models";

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

const checkoutLink = { id: "cs_1", url: "https://checkout.stripe.com/c/cs_1" };

const urls = {
  checkoutSuccess: "https://studio.test/portal/billing?checkout=success",
  checkoutCancel: "https://studio.test/portal/billing?checkout=canceled",
  portalReturn: "https://studio.test/portal/billing",
};

const setup = ({
  user = profile,
  subscriptions = [],
}: { user?: User | null; subscriptions?: Subscription[] } = {}) => {
  const stripe = {
    createCustomer: vi.fn().mockResolvedValue("cus_new"),
    createSubscriptionCheckout: vi.fn().mockResolvedValue(checkoutLink),
    createPaymentCheckout: vi.fn().mockResolvedValue(checkoutLink),
    createPortalSession: vi
      .fn()
      .mockResolvedValue("https://billing.stripe.com/p/1"),
  };
  const users = {
    findById: vi.fn().mockResolvedValue(user ?? undefined),
    setStripeCustomerId: vi.fn().mockResolvedValue(undefined),
  };
  const subscriptionsRepository = {
    listByUid: vi.fn().mockResolvedValue(subscriptions),
  };
  const service = createBillingService({
    stripe,
    users,
    subscriptions: subscriptionsRepository,
    urls,
  });
  return { service, stripe, users };
};

let context: ReturnType<typeof setup>;

beforeEach(() => {
  context = setup();
});

describe("startPlanCheckout", () => {
  it("creates a Stripe customer on first checkout and saves its id", async () => {
    const link = await context.service.startPlanCheckout({
      uid: "client-uid",
      plan: "care_pro",
    });

    expect(link).toEqual(checkoutLink);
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
      successUrl: urls.checkoutSuccess,
      cancelUrl: urls.checkoutCancel,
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
    ).resolves.toEqual(checkoutLink);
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
    ).resolves.toEqual(checkoutLink);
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

describe("createPaymentCheckout", () => {
  it("charges a client a one-time amount on their customer", async () => {
    const link = await context.service.createPaymentCheckout({
      uid: "client-uid",
      description: "Project deposit (50%)",
      amount: 475000,
    });

    expect(link).toEqual(checkoutLink);
    expect(context.stripe.createPaymentCheckout).toHaveBeenCalledWith({
      customerId: "cus_new",
      uid: "client-uid",
      description: "Project deposit (50%)",
      amount: 475000,
      successUrl: urls.checkoutSuccess,
      cancelUrl: urls.checkoutCancel,
    });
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
