import { beforeEach, describe, expect, it } from "vitest";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { createSubscriptionsRepository } from "@/lib/repositories/subscriptions-repository";
import type { Subscription } from "@/lib/types/models";
import { clearFirestore } from "@/tests/support/emulator";

const subscriptions = createSubscriptionsRepository(getAdminFirestore());

const buildSubscription = (
  overrides: Partial<Subscription> = {},
): Subscription => ({
  id: "sub_1",
  uid: "client-uid",
  stripeSubscriptionId: "sub_1",
  plan: "care_pro",
  status: "active",
  currentPeriodEnd: new Date("2026-05-01T00:00:00.000Z"),
  lastEventAt: new Date("2026-04-01T00:00:00.000Z"),
  ...overrides,
});

beforeEach(clearFirestore);

describe("subscriptions repository", () => {
  it("saves a subscription and reads it back", async () => {
    const subscription = buildSubscription();

    await subscriptions.save(subscription);

    expect(await subscriptions.findById(subscription.id)).toEqual(subscription);
  });

  it("updates in place when Stripe reports a new status", async () => {
    await subscriptions.save(buildSubscription());
    await subscriptions.save(buildSubscription({ status: "canceled" }));

    expect((await subscriptions.findById("sub_1"))?.status).toBe("canceled");
  });

  it("returns undefined for an unknown id", async () => {
    expect(await subscriptions.findById("missing")).toBeUndefined();
  });

  it("lists one client's subscriptions, latest period end first", async () => {
    await subscriptions.save(
      buildSubscription({
        id: "sub_early",
        currentPeriodEnd: new Date("2026-01-01T00:00:00Z"),
      }),
    );
    await subscriptions.save(
      buildSubscription({
        id: "sub_late",
        currentPeriodEnd: new Date("2026-09-01T00:00:00Z"),
      }),
    );
    await subscriptions.save(
      buildSubscription({ id: "sub_theirs", uid: "someone-else" }),
    );

    const listed = await subscriptions.listByUid("client-uid");

    expect(listed.map(({ id }) => id)).toEqual(["sub_late", "sub_early"]);
  });

  it("lists the plans set up from one project request, guests' included", async () => {
    await subscriptions.save(
      buildSubscription({
        id: "sub_guest",
        uid: null,
        plan: "custom",
        name: "Website care",
        projectRequestId: "request-1",
      }),
    );
    await subscriptions.save(
      buildSubscription({ id: "sub_other", projectRequestId: "request-2" }),
    );

    const listed = await subscriptions.listByProjectRequestId("request-1");

    expect(listed.map(({ id }) => id)).toEqual(["sub_guest"]);
  });

  it("lists every subscription, latest period end first", async () => {
    await subscriptions.save(
      buildSubscription({
        id: "sub_early",
        currentPeriodEnd: new Date("2026-01-01T00:00:00Z"),
      }),
    );
    await subscriptions.save(
      buildSubscription({
        id: "sub_late",
        uid: "someone-else",
        currentPeriodEnd: new Date("2026-09-01T00:00:00Z"),
      }),
    );

    const listed = await subscriptions.listAll();

    expect(listed.map(({ id }) => id)).toEqual(["sub_late", "sub_early"]);
  });

  it("rejects an unknown plan", async () => {
    await expect(
      // @ts-expect-error: guards against untyped callers.
      subscriptions.save(buildSubscription({ plan: "gold" })),
    ).rejects.toThrow();
  });

  it("replaces a subscription only when the check on the stored one passes", async () => {
    await subscriptions.save(buildSubscription({ status: "canceled" }));

    const written = await subscriptions.replaceIf(
      buildSubscription({ status: "active" }),
      (stored) => stored?.status !== "canceled",
    );

    expect(written).toBe(false);
    expect((await subscriptions.findById("sub_1"))?.status).toBe("canceled");
  });
});
