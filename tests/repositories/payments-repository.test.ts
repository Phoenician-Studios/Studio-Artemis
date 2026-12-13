import { beforeEach, describe, expect, it } from "vitest";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { requestPaymentSync } from "@/lib/payment-requests/request-payment";
import { createPaymentRequestsRepository } from "@/lib/repositories/payment-requests-repository";
import { createPaymentsRepository } from "@/lib/repositories/payments-repository";
import type { Payment, PaymentRequest } from "@/lib/types/models";
import { paymentSchema } from "@/lib/validation/payment";
import { clearFirestore } from "@/tests/support/emulator";

const payments = createPaymentsRepository(getAdminFirestore());
const paymentRequests = createPaymentRequestsRepository(getAdminFirestore());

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
  source: "stripe",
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

  // Payments stored before manual ones existed have no source field.
  it("reads a payment stored without a source as one from Stripe", async () => {
    const legacy: Record<string, unknown> = { ...buildPayment() };
    delete legacy.id;
    delete legacy.source;
    await getAdminFirestore()
      .collection("payments")
      .doc("cs_legacy")
      .set(legacy);

    expect((await payments.findById("cs_legacy"))?.source).toBe("stripe");
  });

  it("creates, updates and removes a manual payment under a generated id", async () => {
    const created = await payments.create({
      uid: "client-uid",
      projectRequestId: "request-1",
      checkoutSessionId: null,
      invoiceId: null,
      paymentIntentId: null,
      amount: 150000,
      currency: "usd",
      description: "Bank transfer",
      note: "Bank transfer",
      status: "paid",
      createdAt: new Date("2024-03-05T00:00:00.000Z"),
      source: "manual",
    });
    await payments.update(created.id, (stored) => ({
      ...stored,
      amount: 99900,
    }));

    expect(created.id).not.toBe("cs_test_1");
    expect(await payments.findById(created.id)).toEqual({
      ...created,
      amount: 99900,
    });
    expect(await payments.remove(created.id)).toBe(true);
    expect(await payments.findById(created.id)).toBeUndefined();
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

  it("creates or rebuilds a payment from the stored one", async () => {
    const created = await payments.upsert("cs_test_1", (stored) =>
      stored ? undefined : buildPayment({ status: "pending" }),
    );
    const settled = await payments.upsert(
      "cs_test_1",
      (stored) => stored && { ...stored, status: "paid" },
    );
    const skipped = await payments.upsert("cs_test_1", () => undefined);

    expect(created?.status).toBe("pending");
    expect(settled?.status).toBe("paid");
    expect(skipped).toBeUndefined();
    expect(await payments.findById("cs_test_1")).toEqual(buildPayment());
  });

  it("hands the check undefined when nothing is stored yet", async () => {
    const written = await payments.replaceIf(
      buildPayment(),
      (stored) => stored === undefined,
    );

    expect(written).toBe(true);
    expect(await payments.findById("cs_test_1")).toEqual(buildPayment());
  });

  describe("upserting a payment with its request", () => {
    const createRequest = () =>
      paymentRequests.create({
        uid: "client-uid",
        projectRequestId: "project-a",
        items: [{ description: "Project deposit", amount: 150000 }],
        amount: 150000,
        currency: "usd",
        status: "open",
        createdAt: new Date("2026-03-30T00:00:00.000Z"),
        source: "stripe",
      });

    const filedUnderRequest = (
      stored: Payment | undefined,
      request: PaymentRequest | undefined,
    ) =>
      buildPayment({
        paymentRequestId: request?.id,
        projectRequestId: stored
          ? stored.projectRequestId
          : request?.projectRequestId,
      });

    it("hands the change the request and the payment as stored", async () => {
      const request = await createRequest();

      const written = await payments.upsertWithRequest(
        "cs_test_1",
        request.id,
        filedUnderRequest,
      );

      expect(written?.projectRequestId).toBe("project-a");
      expect(await payments.findById("cs_test_1")).toEqual(written);
    });

    it("hands the change no request when there is none", async () => {
      const seen: (PaymentRequest | undefined)[] = [];

      await payments.upsertWithRequest("cs_test_1", undefined, (_, request) => {
        seen.push(request);
        return buildPayment();
      });
      await payments.upsertWithRequest("cs_test_1", "deleted", (_, request) => {
        seen.push(request);
        return undefined;
      });

      expect(seen).toEqual([undefined, undefined]);
    });

    // The webhook reads the request, then an admin moves it to project B
    // before the payment is written. Reading the request in the payment's
    // transaction means the money still ends up with the request.
    it("files the payment under the request's project when a move overlaps", async () => {
      const request = await createRequest();
      let move: Promise<unknown> | undefined;

      await payments.upsertWithRequest(
        "cs_test_1",
        request.id,
        (stored, current) => {
          move ??= paymentRequests.updateWithPayments(
            request.id,
            (storedRequest) => ({
              ...storedRequest,
              projectRequestId: "project-b",
            }),
            requestPaymentSync,
          );
          return filedUnderRequest(stored, current);
        },
      );
      await move;

      expect(
        (await paymentRequests.findById(request.id))?.projectRequestId,
      ).toBe("project-b");
      expect((await payments.findById("cs_test_1"))?.projectRequestId).toBe(
        "project-b",
      );
    });

    it("files the payment under the project the request was moved to", async () => {
      const request = await createRequest();
      await paymentRequests.update(request.id, (stored) => ({
        ...stored,
        projectRequestId: "project-b",
      }));

      await payments.upsertWithRequest(
        "cs_test_1",
        request.id,
        filedUnderRequest,
      );

      expect((await payments.findById("cs_test_1"))?.projectRequestId).toBe(
        "project-b",
      );
    });

    it("lets a stored payment keep its project", async () => {
      const request = await createRequest();
      await payments.save(
        buildPayment({
          paymentRequestId: request.id,
          projectRequestId: "kept",
        }),
      );

      await payments.upsertWithRequest(
        "cs_test_1",
        request.id,
        filedUnderRequest,
      );

      expect((await payments.findById("cs_test_1"))?.projectRequestId).toBe(
        "kept",
      );
    });
  });

  describe("relocating a payment", () => {
    const recorded = buildPayment({
      id: "pay_manual",
      checkoutSessionId: null,
      paymentIntentId: null,
      source: "manual",
    });
    const recordedData = paymentSchema.parse(recorded);

    it("creates a payment under the id it is placed at", async () => {
      const result = await payments.relocate(undefined, (stored) => {
        expect(stored).toBeUndefined();
        return { id: "cs_linked", payment: recordedData };
      });

      expect(result).toEqual({
        status: "saved",
        payment: { ...recorded, id: "cs_linked" },
      });
      expect(await payments.findById("cs_linked")).toEqual({
        ...recorded,
        id: "cs_linked",
      });
    });

    it("generates an id when the placement has none", async () => {
      const result = await payments.relocate(undefined, () => ({
        id: undefined,
        payment: recordedData,
      }));

      if (result.status !== "saved") throw new Error("Expected a save.");
      expect(await payments.findById(result.payment.id)).toEqual(
        result.payment,
      );
    });

    it("moves a payment to its new id and removes the old one", async () => {
      await payments.save(recorded);

      await payments.relocate("pay_manual", (stored) => ({
        id: "in_linked",
        payment: { ...recordedData, note: stored?.note ?? "moved" },
      }));

      expect(await payments.findById("pay_manual")).toBeUndefined();
      expect((await payments.findById("in_linked"))?.note).toBe("moved");
    });

    it("rewrites a payment in place when its id stays", async () => {
      await payments.save(recorded);

      const result = await payments.relocate("pay_manual", () => ({
        id: "pay_manual",
        payment: { ...recordedData, amount: 99 },
      }));

      expect(result.status).toBe("saved");
      expect((await payments.findById("pay_manual"))?.amount).toBe(99);
    });

    it("writes nothing when another payment holds the id", async () => {
      await payments.save(recorded);
      await payments.save(buildPayment({ id: "cs_taken" }));

      const result = await payments.relocate("pay_manual", () => ({
        id: "cs_taken",
        payment: recordedData,
      }));

      expect(result).toEqual({ status: "taken" });
      expect(await payments.findById("pay_manual")).toEqual(recorded);
      expect((await payments.findById("cs_taken"))?.source).toBe("stripe");
    });

    // The emulator settles two transactions that read the same missing
    // document by making one wait for the other's lock for a few seconds,
    // longer than the default test timeout on a slow runner.
    it("lets only one of two concurrent saves claim an id", async () => {
      const claim = () =>
        payments.relocate(undefined, () => ({
          id: "pi_claimed",
          payment: recordedData,
        }));

      const results = await Promise.all([claim(), claim()]);

      expect(results.map(({ status }) => status).sort()).toEqual([
        "saved",
        "taken",
      ]);
    }, 20_000);
  });
});
