import { beforeEach, describe, expect, it } from "vitest";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { createSubscriptionRequestsRepository } from "@/lib/repositories/subscription-requests-repository";
import type { SubscriptionRequestData } from "@/lib/types/models";
import { clearFirestore } from "@/tests/support/emulator";

const subscriptionRequests =
  createSubscriptionRequestsRepository(getAdminFirestore());

const buildRequest = (
  overrides: Partial<SubscriptionRequestData> = {},
): SubscriptionRequestData => ({
  uid: "client-uid",
  planName: "Website care",
  monthlyAmount: 4900,
  currency: "usd",
  status: "open",
  createdAt: new Date("2026-11-01T00:00:00.000Z"),
  source: "stripe",
  ...overrides,
});

beforeEach(clearFirestore);

describe("subscription requests repository", () => {
  it("creates a request with a generated id and reads it back", async () => {
    const created = await subscriptionRequests.create(
      buildRequest({ projectRequestId: "request-1" }),
    );

    expect(created.id).toEqual(expect.any(String));
    expect(await subscriptionRequests.findById(created.id)).toEqual(created);
  });

  it("refuses a request without a monthly amount", async () => {
    await expect(
      subscriptionRequests.create(buildRequest({ monthlyAmount: 0 })),
    ).rejects.toThrow();
  });

  it("lists one client's requests newest first", async () => {
    const older = await subscriptionRequests.create(
      buildRequest({ createdAt: new Date("2026-10-01T00:00:00Z") }),
    );
    const newer = await subscriptionRequests.create(buildRequest());
    await subscriptionRequests.create(buildRequest({ uid: "someone-else" }));

    const listed = await subscriptionRequests.listByUid("client-uid");

    expect(listed.map(({ id }) => id)).toEqual([newer.id, older.id]);
  });

  it("lists the requests made from one project request", async () => {
    const fromRequest = await subscriptionRequests.create(
      buildRequest({ projectRequestId: "request-1" }),
    );
    await subscriptionRequests.create(buildRequest());

    const listed =
      await subscriptionRequests.listByProjectRequestId("request-1");

    expect(listed.map(({ id }) => id)).toEqual([fromRequest.id]);
  });

  it("counts a client's requests still waiting on them", async () => {
    await subscriptionRequests.create(buildRequest());
    await subscriptionRequests.create(
      buildRequest({ status: "processing", subscriptionId: "sub_1" }),
    );
    await subscriptionRequests.create(buildRequest({ status: "canceled" }));
    await subscriptionRequests.create(buildRequest({ status: "paid" }));
    await subscriptionRequests.create(buildRequest({ uid: "someone-else" }));

    expect(await subscriptionRequests.countDueByUid("client-uid")).toBe(2);
  });

  it("drops a cleared subscription id when updating", async () => {
    const { id } = await subscriptionRequests.create(
      buildRequest({ status: "processing", subscriptionId: "sub_1" }),
    );

    await subscriptionRequests.update(id, (stored) => ({
      ...stored,
      status: "open",
      subscriptionId: undefined,
      failedSubscriptionIds: ["sub_1"],
    }));

    const stored = await subscriptionRequests.findById(id);
    expect(stored?.status).toBe("open");
    expect(stored).not.toHaveProperty("subscriptionId");
    expect(stored?.failedSubscriptionIds).toEqual(["sub_1"]);
  });
});
