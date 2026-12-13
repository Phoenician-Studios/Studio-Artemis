import { beforeEach, describe, expect, it } from "vitest";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { createPaymentRequestsRepository } from "@/lib/repositories/payment-requests-repository";
import type { PaymentRequestData } from "@/lib/types/models";
import { clearFirestore } from "@/tests/support/emulator";

const paymentRequests = createPaymentRequestsRepository(getAdminFirestore());

const buildRequest = (
  overrides: Partial<PaymentRequestData> = {},
): PaymentRequestData => ({
  uid: "client-uid",
  items: [
    { description: "Homepage design", amount: 120000 },
    { description: "Booking integration", amount: 80000 },
  ],
  amount: 200000,
  currency: "usd",
  status: "open",
  createdAt: new Date("2026-11-01T00:00:00.000Z"),
  source: "stripe",
  ...overrides,
});

beforeEach(clearFirestore);

describe("payment requests repository", () => {
  it("creates a request with a generated id and reads it back", async () => {
    const created = await paymentRequests.create(
      buildRequest({ note: "Due before kickoff." }),
    );

    expect(created.id).toEqual(expect.any(String));
    expect(await paymentRequests.findById(created.id)).toEqual(created);
  });

  it("refuses a request whose amount isn't the sum of its items", async () => {
    await expect(
      paymentRequests.create(buildRequest({ amount: 1 })),
    ).rejects.toThrow();
  });

  it("lists one client's requests newest first", async () => {
    const older = await paymentRequests.create(
      buildRequest({ createdAt: new Date("2026-10-01T00:00:00Z") }),
    );
    const newer = await paymentRequests.create(buildRequest());
    await paymentRequests.create(buildRequest({ uid: "someone-else" }));

    const listed = await paymentRequests.listByUid("client-uid");

    expect(listed.map(({ id }) => id)).toEqual([newer.id, older.id]);
  });

  it("lists the requests made from one project request", async () => {
    const fromRequest = await paymentRequests.create(
      buildRequest({ projectRequestId: "request-1" }),
    );
    await paymentRequests.create(buildRequest());

    const listed = await paymentRequests.listByProjectRequestId("request-1");

    expect(listed.map(({ id }) => id)).toEqual([fromRequest.id]);
  });

  it("lists the requests that bill one work item", async () => {
    const billing = await paymentRequests.create(
      buildRequest({ workItemIds: ["item-1", "item-2"] }),
    );
    await paymentRequests.create(buildRequest({ workItemIds: ["item-3"] }));
    await paymentRequests.create(buildRequest());

    const listed = await paymentRequests.listByWorkItemId("item-2");

    expect(listed.map(({ id }) => id)).toEqual([billing.id]);
  });

  it("counts only a client's open requests", async () => {
    await paymentRequests.create(buildRequest());
    await paymentRequests.create(buildRequest());
    await paymentRequests.create(buildRequest({ status: "paid" }));
    await paymentRequests.create(buildRequest({ uid: "someone-else" }));

    expect(await paymentRequests.countDueByUid("client-uid")).toBe(2);
  });

  it("updates a request from its stored state", async () => {
    const { id } = await paymentRequests.create(buildRequest());

    const updated = await paymentRequests.update(id, (stored) => ({
      ...stored,
      status: "canceled",
    }));

    expect(updated?.status).toBe("canceled");
    expect((await paymentRequests.findById(id))?.status).toBe("canceled");
  });

  it("leaves a request alone when the change returns nothing", async () => {
    const created = await paymentRequests.create(buildRequest());

    expect(await paymentRequests.update(created.id, () => undefined)).toBe(
      undefined,
    );
    expect(await paymentRequests.findById(created.id)).toEqual(created);
  });

  it("writes nothing for an unknown id", async () => {
    expect(
      await paymentRequests.update("missing", (stored) => stored),
    ).toBeUndefined();
    expect(await paymentRequests.findById("missing")).toBeUndefined();
  });
});
