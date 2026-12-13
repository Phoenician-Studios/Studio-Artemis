// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import type { z } from "zod";
import {
  ManualPaymentNotFoundError,
  RequestPaymentReadOnlyError,
  StripePaymentReadOnlyError,
} from "@/lib/services/manual-payment-errors";
import { createManualPaymentService } from "@/lib/services/manual-payment-service";
import { ProjectRequestNotFoundError } from "@/lib/services/project-request-errors";
import type {
  ManualPaymentInput,
  Payment,
  ProjectRequest,
} from "@/lib/types/models";
import { paymentSchema } from "@/lib/validation/payment";
import {
  aPayment,
  aPaymentRequest,
  aProjectRequest,
} from "@/tests/support/portal-fixtures";

const input: ManualPaymentInput = {
  amount: 150000,
  currency: "usd",
  paidOn: new Date("2024-03-05T00:00:00.000Z"),
  note: "Bank transfer",
};

const aManualPayment = (overrides: Partial<Payment> = {}): Payment =>
  aPayment({
    id: "pay_manual",
    projectRequestId: "req_1",
    checkoutSessionId: null,
    paymentIntentId: null,
    description: "Bank transfer",
    note: "Bank transfer",
    source: "manual",
    ...overrides,
  });

const stripePayment = aPayment({ projectRequestId: "req_1" });

const setup = ({
  requests = [aProjectRequest()],
  stored = [aManualPayment(), stripePayment],
}: { requests?: ProjectRequest[]; stored?: Payment[] } = {}) => {
  const store = new Map(stored.map((payment) => [payment.id, payment]));
  let created = 0;
  const projectRequests = {
    findById: vi.fn(async (id: string) =>
      requests.find((request) => request.id === id),
    ),
  };
  const payments = {
    create: vi.fn(async (data: z.input<typeof paymentSchema>) => {
      created += 1;
      const id = created === 1 ? "pay_new" : `pay_new_${created}`;
      const payment = { ...paymentSchema.parse(data), id };
      store.set(payment.id, payment);
      return payment;
    }),
    findById: vi.fn(async (id: string) => store.get(id)),
    update: vi.fn(
      async (id: string, change: (payment: Payment) => Payment | undefined) => {
        const payment = store.get(id);
        const changed = payment && change(payment);
        if (changed) store.set(id, changed);
        return changed;
      },
    ),
    upsert: vi.fn(
      async (
        id: string,
        change: (payment: Payment | undefined) => Payment | undefined,
      ) => {
        const changed = change(store.get(id));
        if (changed) store.set(id, changed);
        return changed;
      },
    ),
    remove: vi.fn(async (id: string) => store.delete(id)),
    listByPaymentRequestId: vi.fn(async (paymentRequestId: string) =>
      [...store.values()].filter(
        (payment) => payment.paymentRequestId === paymentRequestId,
      ),
    ),
  };
  const service = createManualPaymentService({ projectRequests, payments });
  return { service, store, payments };
};

describe("recordPayment", () => {
  it("stores a paid manual payment on the project and its client", async () => {
    const { service, payments } = setup();

    await service.recordPayment("req_1", input);

    expect(payments.create).toHaveBeenCalledWith({
      uid: "ada",
      projectRequestId: "req_1",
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
  });

  it("describes a payment without a note as recorded by the studio", async () => {
    const { service, payments } = setup();

    await service.recordPayment("req_1", { ...input, note: undefined });

    expect(payments.create).toHaveBeenCalledWith(
      expect.objectContaining({
        description: "Payment recorded by the studio",
        note: undefined,
      }),
    );
  });

  it("keeps a guest project's payment without a client", async () => {
    const { service, payments } = setup({
      requests: [aProjectRequest({ uid: null })],
    });

    await service.recordPayment("req_1", input);

    expect(payments.create).toHaveBeenCalledWith(
      expect.objectContaining({ uid: null }),
    );
  });

  it("refuses a project that doesn't exist", async () => {
    const { service, payments } = setup({ requests: [] });

    await expect(service.recordPayment("req_1", input)).rejects.toThrow(
      ProjectRequestNotFoundError,
    );
    expect(payments.create).not.toHaveBeenCalled();
  });
});

describe("updatePayment", () => {
  const target = { projectRequestId: "req_1", paymentId: "pay_manual" };

  it("saves the new amount, currency, date and note", async () => {
    const { service, store } = setup();

    await service.updatePayment(target, {
      amount: 99900,
      currency: "eur",
      paidOn: new Date("2023-01-02T00:00:00.000Z"),
      note: undefined,
    });

    expect(store.get("pay_manual")).toEqual({
      ...aManualPayment(),
      amount: 99900,
      currency: "eur",
      createdAt: new Date("2023-01-02T00:00:00.000Z"),
      description: "Payment recorded by the studio",
      note: undefined,
    });
  });

  it("never edits a payment from Stripe", async () => {
    const { service, store } = setup();

    await expect(
      service.updatePayment({ ...target, paymentId: stripePayment.id }, input),
    ).rejects.toThrow(StripePaymentReadOnlyError);
    expect(store.get(stripePayment.id)).toEqual(stripePayment);
  });

  it("refuses a payment that's missing or on another project", async () => {
    const { service } = setup();

    await expect(
      service.updatePayment({ ...target, paymentId: "gone" }, input),
    ).rejects.toThrow(ManualPaymentNotFoundError);
    await expect(
      service.updatePayment({ ...target, projectRequestId: "req_2" }, input),
    ).rejects.toThrow(ManualPaymentNotFoundError);
  });
});

describe("deletePayment", () => {
  const target = { projectRequestId: "req_1", paymentId: "pay_manual" };

  it("deletes a manual payment", async () => {
    const { service, store } = setup();

    await service.deletePayment(target);

    expect(store.has("pay_manual")).toBe(false);
  });

  it("never deletes a payment from Stripe", async () => {
    const { service, payments } = setup();

    await expect(
      service.deletePayment({ ...target, paymentId: stripePayment.id }),
    ).rejects.toThrow(StripePaymentReadOnlyError);
    expect(payments.remove).not.toHaveBeenCalled();
  });

  it("refuses a payment that's missing or on another project", async () => {
    const { service, payments } = setup();

    await expect(
      service.deletePayment({ ...target, paymentId: "gone" }),
    ).rejects.toThrow(ManualPaymentNotFoundError);
    await expect(
      service.deletePayment({ ...target, projectRequestId: "req_2" }),
    ).rejects.toThrow(ManualPaymentNotFoundError);
    expect(payments.remove).not.toHaveBeenCalled();
  });

  it("reports a payment deleted in the meantime as missing", async () => {
    const { service, payments } = setup();
    payments.remove.mockResolvedValue(false);

    await expect(service.deletePayment(target)).rejects.toThrow(
      ManualPaymentNotFoundError,
    );
  });
});

describe("payments that follow a payment request", () => {
  const requestPayment = aManualPayment({
    id: "pay_request",
    paymentRequestId: "pr_1",
  });

  it("refuses to edit one directly", async () => {
    const { service } = setup({ stored: [requestPayment] });

    await expect(
      service.updatePayment(
        { projectRequestId: "req_1", paymentId: "pay_request" },
        input,
      ),
    ).rejects.toThrow(RequestPaymentReadOnlyError);
  });

  it("refuses to delete one directly", async () => {
    const { service, store } = setup({ stored: [requestPayment] });

    await expect(
      service.deletePayment({
        projectRequestId: "req_1",
        paymentId: "pay_request",
      }),
    ).rejects.toThrow(RequestPaymentReadOnlyError);
    expect(store.has("pay_request")).toBe(true);
  });
});

describe("syncRequestPayment", () => {
  const paidOn = new Date("2024-03-05T00:00:00.000Z");
  const paidRequest = aPaymentRequest({
    projectRequestId: "req_1",
    status: "paid",
    source: "manual",
    currency: "eur",
    createdAt: paidOn,
    paidAt: paidOn,
    paidAmount: 200000,
  });
  const requestPaymentId = "request-pr_1";
  const linkedTo = (store: Map<string, Payment>, paymentRequestId: string) =>
    [...store.values()].filter(
      (payment) => payment.paymentRequestId === paymentRequestId,
    );

  it("records the money of a request the studio marked paid under an id of its own", async () => {
    const { service, store, payments } = setup({ stored: [] });

    await service.syncRequestPayment(paidRequest);

    expect(payments.create).not.toHaveBeenCalled();
    expect(store.get(requestPaymentId)).toEqual({
      id: requestPaymentId,
      uid: "ada",
      projectRequestId: "req_1",
      paymentRequestId: "pr_1",
      checkoutSessionId: null,
      invoiceId: null,
      paymentIntentId: null,
      amount: 200000,
      currency: "eur",
      description: "Homepage design and 1 more service",
      status: "paid",
      createdAt: paidOn,
      source: "manual",
    });
  });

  it("records one payment when two saves of the request overlap", async () => {
    const { service, store } = setup({ stored: [] });

    await Promise.all([
      service.syncRequestPayment(paidRequest),
      service.syncRequestPayment(paidRequest),
    ]);

    expect(linkedTo(store, "pr_1")).toHaveLength(1);
  });

  it("updates the recorded payment when the request changes", async () => {
    const recorded = aManualPayment({
      id: requestPaymentId,
      paymentRequestId: "pr_1",
    });
    const { service, store, payments } = setup({ stored: [recorded] });

    await service.syncRequestPayment({
      ...paidRequest,
      amount: 90000,
      paidAmount: 90000,
      items: [{ description: "Logo", amount: 90000 }],
      projectRequestId: undefined,
    });

    expect(payments.create).not.toHaveBeenCalled();
    expect(store.get(requestPaymentId)).toMatchObject({
      amount: 90000,
      description: "Logo",
      projectRequestId: undefined,
    });
  });

  // Payments recorded before the request's own id existed got generated ids.
  it("replaces earlier recorded payments with the request's own", async () => {
    const legacy = aManualPayment({ id: "pay_pr", paymentRequestId: "pr_1" });
    const duplicate = aManualPayment({
      id: "pay_pr_2",
      paymentRequestId: "pr_1",
    });
    const { service, store } = setup({ stored: [legacy, duplicate] });

    await service.syncRequestPayment(paidRequest);

    expect(linkedTo(store, "pr_1").map(({ id }) => id)).toEqual([
      requestPaymentId,
    ]);
    expect(store.get(requestPaymentId)).toMatchObject({ amount: 200000 });
  });

  it("removes the recorded payments once the request is no longer paid", async () => {
    const recorded = aManualPayment({
      id: requestPaymentId,
      paymentRequestId: "pr_1",
    });
    const legacy = aManualPayment({ id: "pay_pr", paymentRequestId: "pr_1" });
    const { service, store } = setup({ stored: [recorded, legacy] });

    await service.syncRequestPayment(aPaymentRequest());

    expect(linkedTo(store, "pr_1")).toEqual([]);
  });

  it("never touches the Stripe payment of a request", async () => {
    const stripe = aPayment({ id: "cs_pr", paymentRequestId: "pr_1" });
    const { service, store, payments } = setup({ stored: [stripe] });

    await service.syncRequestPayment(aPaymentRequest({ status: "paid" }));

    expect(store.get("cs_pr")).toEqual(stripe);
    expect(payments.upsert).not.toHaveBeenCalled();
  });

  it("leaves the Stripe payment of a request the studio marked paid", async () => {
    const stripe = aPayment({ id: "cs_pr", paymentRequestId: "pr_1" });
    const { service, store } = setup({ stored: [stripe] });

    await service.syncRequestPayment(paidRequest);

    expect(store.get("cs_pr")).toEqual(stripe);
  });
});
