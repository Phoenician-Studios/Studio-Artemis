import { beforeEach, describe, expect, it } from "vitest";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { requestPaymentSync } from "@/lib/payment-requests/request-payment";
import { createPaymentRequestsRepository } from "@/lib/repositories/payment-requests-repository";
import { createPaymentsRepository } from "@/lib/repositories/payments-repository";
import type { Payment, PaymentRequestData } from "@/lib/types/models";
import { clearFirestore } from "@/tests/support/emulator";

const paymentRequests = createPaymentRequestsRepository(getAdminFirestore());
const payments = createPaymentsRepository(getAdminFirestore());

const buildPayment = (overrides: Partial<Payment> = {}): Payment => ({
  id: "cs_1",
  uid: "client-uid",
  checkoutSessionId: "cs_1",
  invoiceId: null,
  paymentIntentId: "pi_1",
  amount: 200000,
  currency: "usd",
  description: "Homepage design",
  status: "paid",
  createdAt: new Date("2026-11-02T00:00:00.000Z"),
  source: "stripe",
  ...overrides,
});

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

  it("moves a request's payments with it to another project", async () => {
    const { id } = await paymentRequests.create(
      buildRequest({ projectRequestId: "request-1" }),
    );
    const stripePayment = buildPayment({
      paymentRequestId: id,
      projectRequestId: "request-1",
    });
    const otherPayment = buildPayment({
      id: "cs_2",
      checkoutSessionId: "cs_2",
      projectRequestId: "request-1",
    });
    await payments.save(stripePayment);
    await payments.save(otherPayment);

    const updated = await paymentRequests.updateWithPayments(
      id,
      (stored) => ({
        ...stored,
        projectRequestId: "request-2",
      }),
      requestPaymentSync,
    );

    expect(updated?.projectRequestId).toBe("request-2");
    expect(await payments.findById("cs_1")).toEqual({
      ...stripePayment,
      projectRequestId: "request-2",
    });
    expect(await payments.findById("cs_2")).toEqual(otherPayment);
  });

  it("takes a request's payments off the project it was unlinked from", async () => {
    const { id } = await paymentRequests.create(
      buildRequest({ projectRequestId: "request-1" }),
    );
    await payments.save(
      buildPayment({ paymentRequestId: id, projectRequestId: "request-1" }),
    );

    await paymentRequests.updateWithPayments(
      id,
      (stored) => ({
        ...stored,
        projectRequestId: undefined,
      }),
      requestPaymentSync,
    );

    expect((await payments.findById("cs_1"))?.projectRequestId).toBeUndefined();
  });

  it("moves no payments when the change returns nothing", async () => {
    const { id } = await paymentRequests.create(
      buildRequest({ projectRequestId: "request-1" }),
    );
    const linked = buildPayment({ paymentRequestId: id });
    await payments.save(linked);

    expect(
      await paymentRequests.updateWithPayments(
        id,
        () => undefined,
        requestPaymentSync,
      ),
    ).toBeUndefined();
    expect(await payments.findById("cs_1")).toEqual(linked);
  });

  it("records the money of a request the studio marked paid with the edit", async () => {
    const { id } = await paymentRequests.create(buildRequest());

    await paymentRequests.updateWithPayments(
      id,
      (stored) => ({ ...stored, ...paidByStudio }),
      requestPaymentSync,
    );

    expect(await linkedPayments(id)).toEqual([
      { id: `request-${id}`, amount: 150000, source: "manual" },
    ]);
  });

  it("removes the studio's payments with the edit that reopens the request", async () => {
    const { id } = await paymentRequests.create(buildRequest(paidByStudio));
    await paymentRequests.reconcilePayment(id, requestPaymentSync);
    await payments.save(legacyPayment(id));
    await payments.save(buildPayment({ paymentRequestId: id }));

    await paymentRequests.updateWithPayments(
      id,
      (stored) => ({ ...stored, ...reopened }),
      requestPaymentSync,
    );

    expect(await linkedPayments(id)).toEqual([
      { id: "cs_1", amount: 200000, source: "stripe" },
    ]);
  });

  it("writes nothing for an unknown id", async () => {
    expect(
      await paymentRequests.update("missing", (stored) => stored),
    ).toBeUndefined();
    expect(await paymentRequests.findById("missing")).toBeUndefined();
  });
});

// The studio recorded it as paid, for less than it asked.
const paidByStudio = {
  status: "paid",
  source: "manual",
  paidAt: new Date("2026-11-03T00:00:00.000Z"),
  paidAmount: 150000,
} satisfies Partial<PaymentRequestData>;

const reopened = {
  status: "open",
  source: "stripe",
  paidAt: undefined,
  paidAmount: undefined,
} satisfies Partial<PaymentRequestData>;

// Recorded under a generated id, before requests had their own.
const legacyPayment = (paymentRequestId: string) =>
  buildPayment({
    id: "pay_legacy",
    paymentRequestId,
    checkoutSessionId: null,
    paymentIntentId: null,
    source: "manual",
  });

const linkedPayments = async (paymentRequestId: string) =>
  (await payments.listByPaymentRequestId(paymentRequestId))
    .map(({ id, amount, source }) => ({ id, amount, source }))
    .sort((a, b) => a.id.localeCompare(b.id));

describe("reconcilePayment", () => {
  it("records the money of a request the studio marked paid", async () => {
    const { id } = await paymentRequests.create(
      buildRequest({ ...paidByStudio, projectRequestId: "request-1" }),
    );

    await paymentRequests.reconcilePayment(id, requestPaymentSync);

    expect(await payments.findById(`request-${id}`)).toMatchObject({
      uid: "client-uid",
      projectRequestId: "request-1",
      paymentRequestId: id,
      amount: 150000,
      createdAt: paidByStudio.paidAt,
      source: "manual",
    });
  });

  // Save A marks the request paid and pauses before its sync; save B
  // reopens it; A's sync then runs. It must not bring the money back.
  it("records no payment when a stale sync runs after the request reopened", async () => {
    const { id } = await paymentRequests.create(buildRequest());
    await paymentRequests.update(id, (stored) => ({
      ...stored,
      ...paidByStudio,
    }));
    await paymentRequests.update(id, (stored) => ({ ...stored, ...reopened }));

    await paymentRequests.reconcilePayment(id, requestPaymentSync);

    expect(await linkedPayments(id)).toEqual([]);
  });

  it("keeps the payment when a stale sync runs after the request was paid", async () => {
    const { id } = await paymentRequests.create(buildRequest());
    await paymentRequests.update(id, (stored) => ({ ...stored, ...reopened }));
    await paymentRequests.update(id, (stored) => ({
      ...stored,
      ...paidByStudio,
    }));

    await paymentRequests.reconcilePayment(id, requestPaymentSync);

    expect(await linkedPayments(id)).toEqual([
      { id: `request-${id}`, amount: 150000, source: "manual" },
    ]);
  });

  it("keeps one payment when two syncs of a paid request overlap", async () => {
    const { id } = await paymentRequests.create(buildRequest(paidByStudio));

    await Promise.all([
      paymentRequests.reconcilePayment(id, requestPaymentSync),
      paymentRequests.reconcilePayment(id, requestPaymentSync),
    ]);

    expect(await linkedPayments(id)).toEqual([
      { id: `request-${id}`, amount: 150000, source: "manual" },
    ]);
  });

  it("replaces the studio's earlier payments and leaves Stripe's", async () => {
    const { id } = await paymentRequests.create(buildRequest(paidByStudio));
    await payments.save(legacyPayment(id));
    await payments.save(buildPayment({ paymentRequestId: id }));

    await paymentRequests.reconcilePayment(id, requestPaymentSync);

    expect(await linkedPayments(id)).toEqual([
      { id: "cs_1", amount: 200000, source: "stripe" },
      { id: `request-${id}`, amount: 150000, source: "manual" },
    ]);
  });

  it("removes the payment of a request that no longer exists", async () => {
    await payments.save(
      buildPayment({
        id: "request-gone",
        paymentRequestId: "gone",
        checkoutSessionId: null,
        paymentIntentId: null,
        source: "manual",
      }),
    );

    await paymentRequests.reconcilePayment("gone", requestPaymentSync);

    expect(await payments.findById("request-gone")).toBeUndefined();
  });
});
