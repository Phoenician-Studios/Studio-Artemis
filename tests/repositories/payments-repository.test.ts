import { beforeEach, describe, expect, it } from "vitest";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { createPaymentsRepository } from "@/lib/repositories/payments-repository";
import type { Payment } from "@/lib/types/models";
import { clearFirestore } from "@/tests/support/emulator";

const payments = createPaymentsRepository(getAdminFirestore());

const buildPayment = (overrides: Partial<Payment> = {}): Payment => ({
  id: "cs_test_1",
  uid: "client-uid",
  checkoutSessionId: "cs_test_1",
  invoiceId: null,
  paymentIntentId: "pi_1",
  amount: 150000,
  currency: "usd",
  description: "Project deposit",
  status: "paid",
  createdAt: new Date("2026-04-01T00:00:00.000Z"),
  ...overrides,
});

beforeEach(clearFirestore);

describe("payments repository", () => {
  it("saves a payment under its id and reads it back", async () => {
    const payment = buildPayment();

    await payments.save(payment);

    expect(await payments.findById(payment.id)).toEqual(payment);
  });

  it("is idempotent when the same payment is saved twice", async () => {
    await payments.save(buildPayment({ status: "pending" }));
    await payments.save(buildPayment({ status: "paid" }));

    const listed = await payments.listAll();

    expect(listed).toHaveLength(1);
    expect(listed[0]?.status).toBe("paid");
  });

  it("returns undefined for an unknown id", async () => {
    expect(await payments.findById("missing")).toBeUndefined();
  });

  it("lists one client's payments newest first", async () => {
    await payments.save(
      buildPayment({ id: "old", createdAt: new Date("2026-01-01T00:00:00Z") }),
    );
    await payments.save(
      buildPayment({ id: "new", createdAt: new Date("2026-02-01T00:00:00Z") }),
    );
    await payments.save(buildPayment({ id: "theirs", uid: "someone-else" }));

    const listed = await payments.listByUid("client-uid");

    expect(listed.map(({ id }) => id)).toEqual(["new", "old"]);
  });

  it("lists the payments requested from one project request, newest first", async () => {
    await payments.save(
      buildPayment({
        id: "old",
        uid: null,
        projectRequestId: "request-1",
        createdAt: new Date("2026-01-01T00:00:00Z"),
      }),
    );
    await payments.save(
      buildPayment({
        id: "new",
        projectRequestId: "request-1",
        createdAt: new Date("2026-02-01T00:00:00Z"),
      }),
    );
    await payments.save(buildPayment({ id: "other" }));

    const listed = await payments.listByProjectRequestId("request-1");

    expect(listed.map(({ id }) => id)).toEqual(["new", "old"]);
    expect(listed[1]?.uid).toBeNull();
  });

  it("rejects a fractional amount", async () => {
    await expect(
      payments.save(buildPayment({ amount: 10.5 })),
    ).rejects.toThrow();
  });

  it("replaces a payment only when the check on the stored one passes", async () => {
    await payments.save(buildPayment({ status: "paid" }));

    const keptPaid = await payments.replaceIf(
      buildPayment({ status: "failed" }),
      (stored) => stored?.status !== "paid",
    );
    const refunded = await payments.replaceIf(
      buildPayment({ status: "refunded" }),
      (stored) => stored?.status === "paid",
    );

    expect(keptPaid).toBe(false);
    expect(refunded).toBe(true);
    expect((await payments.findById("cs_test_1"))?.status).toBe("refunded");
  });

  it("hands the check undefined when nothing is stored yet", async () => {
    const written = await payments.replaceIf(
      buildPayment(),
      (stored) => stored === undefined,
    );

    expect(written).toBe(true);
    expect(await payments.findById("cs_test_1")).toEqual(buildPayment());
  });
});
