import { describe, expect, it } from "vitest";
import type {
  SubscriptionRequest,
  SubscriptionRequestData,
} from "@/lib/types/models";
import {
  canCancelSubscriptionRequest,
  isStripeBackedSubscriptionRequest,
  isSubscriptionRequestDue,
  subscriptionRequestAfterSubscription,
  subscriptionRequestSchema,
} from "@/lib/validation/subscription-request";

const requestData: SubscriptionRequestData = {
  uid: "client-uid",
  planName: "Website care",
  monthlyAmount: 4900,
  currency: "usd",
  status: "open",
  createdAt: new Date("2026-11-01T00:00:00.000Z"),
  source: "stripe",
};

const openRequest: SubscriptionRequest = { ...requestData, id: "sr_1" };

const startedAt = new Date("2026-11-02T00:00:00.000Z");

describe("subscriptionRequestSchema", () => {
  it("accepts a plan with a name and a monthly amount", () => {
    expect(subscriptionRequestSchema.parse(requestData)).toEqual(requestData);
  });

  it("rejects a plan without a name", () => {
    expect(
      subscriptionRequestSchema.safeParse({ ...requestData, planName: "" })
        .success,
    ).toBe(false);
  });

  it("rejects a free plan", () => {
    expect(
      subscriptionRequestSchema.safeParse({ ...requestData, monthlyAmount: 0 })
        .success,
    ).toBe(false);
  });
});

describe("subscriptionRequestAfterSubscription", () => {
  it("marks an open request paid once its subscription is active", () => {
    expect(
      subscriptionRequestAfterSubscription(openRequest, {
        status: "active",
        subscriptionId: "sub_1",
        at: startedAt,
      }),
    ).toEqual({
      ...openRequest,
      status: "paid",
      subscriptionId: "sub_1",
      paidAt: startedAt,
    });
  });

  it("counts a trial as started", () => {
    expect(
      subscriptionRequestAfterSubscription(openRequest, {
        status: "trialing",
        subscriptionId: "sub_1",
        at: startedAt,
      })?.status,
    ).toBe("paid");
  });

  it("leaves a paid request alone, so replays and renewals change nothing", () => {
    const paid: SubscriptionRequest = {
      ...openRequest,
      status: "paid",
      subscriptionId: "sub_1",
      paidAt: startedAt,
    };
    for (const status of ["active", "past_due", "canceled"] as const) {
      expect(
        subscriptionRequestAfterSubscription(paid, {
          status,
          subscriptionId: "sub_1",
          at: new Date(),
        }),
      ).toBeUndefined();
    }
  });

  it("still records a subscription that started after the request was withdrawn", () => {
    const canceled: SubscriptionRequest = {
      ...openRequest,
      status: "canceled",
      canceledAt: startedAt,
    };
    expect(
      subscriptionRequestAfterSubscription(canceled, {
        status: "active",
        subscriptionId: "sub_1",
        at: startedAt,
      })?.status,
    ).toBe("paid");
  });

  it("marks a request processing while the first payment clears", () => {
    expect(
      subscriptionRequestAfterSubscription(openRequest, {
        status: "incomplete",
        subscriptionId: "sub_1",
        at: startedAt,
      }),
    ).toEqual({
      ...openRequest,
      status: "processing",
      subscriptionId: "sub_1",
    });
  });

  it("reopens a processing request whose first payment never cleared", () => {
    const processing: SubscriptionRequest = {
      ...openRequest,
      status: "processing",
      subscriptionId: "sub_1",
    };
    expect(
      subscriptionRequestAfterSubscription(processing, {
        status: "incomplete_expired",
        subscriptionId: "sub_1",
        at: startedAt,
      }),
    ).toEqual({
      ...openRequest,
      status: "open",
      subscriptionId: undefined,
      failedSubscriptionIds: ["sub_1"],
    });
  });

  it("remembers a failure that arrives before the incomplete event", () => {
    const failed = subscriptionRequestAfterSubscription(openRequest, {
      status: "incomplete_expired",
      subscriptionId: "sub_1",
      at: startedAt,
    });
    expect(failed).toEqual({
      ...openRequest,
      failedSubscriptionIds: ["sub_1"],
    });
    expect(
      failed &&
        subscriptionRequestAfterSubscription(failed, {
          status: "incomplete",
          subscriptionId: "sub_1",
          at: startedAt,
        }),
    ).toBeUndefined();
  });

  it("ignores a cancellation, which may arrive before the plan started", () => {
    const processing: SubscriptionRequest = {
      ...openRequest,
      status: "processing",
      subscriptionId: "sub_1",
    };
    expect(
      subscriptionRequestAfterSubscription(processing, {
        status: "canceled",
        subscriptionId: "sub_1",
        at: startedAt,
      }),
    ).toBeUndefined();
  });

  it("ignores events of other subscriptions while one is processing", () => {
    const processing: SubscriptionRequest = {
      ...openRequest,
      status: "processing",
      subscriptionId: "sub_1",
    };
    expect(
      subscriptionRequestAfterSubscription(processing, {
        status: "incomplete",
        subscriptionId: "sub_2",
        at: startedAt,
      }),
    ).toBeUndefined();
  });
});

describe("request status helpers", () => {
  it("keeps an open or processing request startable, so an unfinished Checkout can resume", () => {
    expect(isSubscriptionRequestDue("open")).toBe(true);
    expect(isSubscriptionRequestDue("processing")).toBe(true);
    expect(isSubscriptionRequestDue("paid")).toBe(false);
    expect(isSubscriptionRequestDue("canceled")).toBe(false);
  });

  it("lets only an untouched request be withdrawn", () => {
    expect(canCancelSubscriptionRequest("open")).toBe(true);
    for (const status of ["processing", "paid", "canceled"] as const) {
      expect(canCancelSubscriptionRequest(status)).toBe(false);
    }
  });
});

describe("subscriptionRequestSchema source", () => {
  it("reads a request stored before manual ones existed as Stripe's", () => {
    const older = { ...requestData, source: undefined };
    expect(subscriptionRequestSchema.parse(older).source).toBe("stripe");
  });
});

describe("subscriptionRequestAfterSubscription on a manual plan", () => {
  it("never lets a Stripe event change a plan the studio recorded", () => {
    const manual: SubscriptionRequest = {
      ...openRequest,
      source: "manual",
      status: "canceled",
      canceledAt: startedAt,
    };
    expect(
      subscriptionRequestAfterSubscription(manual, {
        status: "active",
        subscriptionId: "sub_1",
        at: startedAt,
      }),
    ).toBeUndefined();
  });
});

describe("isStripeBackedSubscriptionRequest", () => {
  it("is false for an open request no subscription has touched", () => {
    expect(isStripeBackedSubscriptionRequest(openRequest)).toBe(false);
  });

  it("is false for a plan the studio recorded", () => {
    expect(
      isStripeBackedSubscriptionRequest({
        ...openRequest,
        source: "manual",
        status: "paid",
      }),
    ).toBe(false);
  });

  it("is true once a subscription is stored on it", () => {
    expect(
      isStripeBackedSubscriptionRequest({
        ...openRequest,
        status: "processing",
        subscriptionId: "sub_1",
      }),
    ).toBe(true);
  });

  it("is true once a subscription's first payment failed", () => {
    expect(
      isStripeBackedSubscriptionRequest({
        ...openRequest,
        failedSubscriptionIds: ["sub_1"],
      }),
    ).toBe(true);
  });

  it("is true for a Stripe plan request that is no longer open", () => {
    expect(
      isStripeBackedSubscriptionRequest({ ...openRequest, status: "paid" }),
    ).toBe(true);
  });
});
