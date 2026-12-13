// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import type { z } from "zod";
import {
  ManualPaymentNotFoundError,
  RequestPaymentReadOnlyError,
  StripePaymentReadOnlyError,
} from "@/lib/services/manual-payment-errors";
import { requestPaymentSync } from "@/lib/payment-requests/request-payment";
import { createManualPaymentService } from "@/lib/services/manual-payment-service";
import { ProjectRequestNotFoundError } from "@/lib/services/project-request-errors";
import type {
  ManualPaymentInput,
  Payment,
  ProjectRequest,
} from "@/lib/types/models";
import { paymentSchema } from "@/lib/validation/payment";
import { aPayment, aProjectRequest } from "@/tests/support/portal-fixtures";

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
    remove: vi.fn(async (id: string) => store.delete(id)),
  };
  const paymentRequests = { reconcilePayment: vi.fn(async () => {}) };
  const service = createManualPaymentService({
    projectRequests,
    paymentRequests,
    payments,
  });
  return { service, store, payments, paymentRequests };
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

// The mapping and the transaction are tested in request-payment.test.ts and
// the payment requests repository's emulator tests.
describe("syncRequestPayment", () => {
  it("reconciles the request's payment from the request as stored", async () => {
    const { service, paymentRequests, payments } = setup();

    await service.syncRequestPayment("pr_1");

    expect(paymentRequests.reconcilePayment).toHaveBeenCalledWith(
      "pr_1",
      requestPaymentSync,
    );
    expect(payments.create).not.toHaveBeenCalled();
  });
});
