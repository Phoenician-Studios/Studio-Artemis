// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import type { z } from "zod";
import type { PaymentPlacement } from "@/lib/repositories/payments-repository";
import {
  ManualPaymentNotFoundError,
  RequestPaymentReadOnlyError,
  StripePaymentReadOnlyError,
  StripeReferenceRefusedError,
} from "@/lib/services/manual-payment-errors";
import { requestPaymentSync } from "@/lib/payment-requests/request-payment";
import { createManualPaymentService } from "@/lib/services/manual-payment-service";
import { ProjectRequestNotFoundError } from "@/lib/services/project-request-errors";
import type {
  StripePaymentLookup,
  StripePaymentRecord,
} from "@/lib/stripe/stripe-gateway";
import type {
  ManualPaymentInput,
  Payment,
  ProjectRequest,
  User,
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

const stripeRecord: StripePaymentRecord = {
  paymentId: "cs_old",
  paymentIntentId: "pi_old",
  invoiceId: null,
  customerId: "cus_ada",
  amount: 320000,
  currency: "eur",
  paidAt: new Date("2023-06-01T10:00:00.000Z"),
};

const paidLookup: StripePaymentLookup = {
  status: "paid",
  payment: stripeRecord,
};

const ada = (overrides: Partial<User> = {}): User => ({
  id: "ada",
  email: "ada@example.com",
  displayName: "Ada",
  role: "client",
  stripeCustomerId: "cus_ada",
  createdAt: new Date("2023-01-01T00:00:00.000Z"),
  ...overrides,
});

const setup = ({
  requests = [aProjectRequest()],
  stored = [aManualPayment(), stripePayment],
  users = [ada()],
  lookup = paidLookup,
}: {
  requests?: ProjectRequest[];
  stored?: Payment[];
  users?: User[];
  lookup?: StripePaymentLookup;
} = {}) => {
  const store = new Map(stored.map((payment) => [payment.id, payment]));
  let created = 0;
  let generated = 0;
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
    // Like the repository's transaction, minus the concurrency.
    relocate: vi.fn(
      async (
        fromId: string | undefined,
        place: (stored: Payment | undefined) => PaymentPlacement,
      ) => {
        const { id, payment } = place(fromId ? store.get(fromId) : undefined);
        generated += 1;
        const toId = id ?? `pay_generated_${generated}`;
        if (toId !== fromId && store.has(toId)) {
          return { status: "taken" } as const;
        }
        const saved = { ...paymentSchema.parse(payment), id: toId };
        if (fromId) store.delete(fromId);
        store.set(toId, saved);
        return { status: "saved", payment: saved } as const;
      },
    ),
    remove: vi.fn(async (id: string) => store.delete(id)),
  };
  const paymentRequests = { reconcilePayment: vi.fn(async () => {}) };
  const stripe = {
    findPaidPayment: vi.fn(async () => lookup),
  };
  const usersRepository = {
    findById: vi.fn(async (id: string) => users.find((user) => user.id === id)),
  };
  const service = createManualPaymentService({
    projectRequests,
    paymentRequests,
    payments,
    stripe,
    users: usersRepository,
  });
  return { service, store, payments, paymentRequests, stripe };
};

const linkedInput = (stripeReference = "pi_old"): ManualPaymentInput => ({
  stripeReference,
  note: "Old invoice",
});

// What the studio records for stripeRecord: Stripe's amount, currency and
// day, the studio's note, and the ids its receipt is found by.
const linkedPayment = (overrides: Partial<Payment> = {}): Payment => ({
  id: "cs_old",
  uid: "ada",
  projectRequestId: "req_1",
  checkoutSessionId: null,
  invoiceId: null,
  paymentIntentId: "pi_old",
  amount: 320000,
  currency: "eur",
  description: "Old invoice",
  note: "Old invoice",
  status: "paid",
  createdAt: new Date("2023-06-01T10:00:00.000Z"),
  source: "manual",
  stripeReference: "pi_old",
  ...overrides,
});

const refusalOf = async (promise: Promise<unknown>) => {
  const error = await promise.then(
    () => undefined,
    (thrown: unknown) => thrown,
  );
  if (!(error instanceof StripeReferenceRefusedError)) {
    throw new Error(`Expected a refusal, got ${String(error)}`);
  }
  return error.reason;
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

describe("recordPayment with a Stripe ID", () => {
  it("stores Stripe's payment under the id its webhook would use", async () => {
    const { service, store, stripe } = setup();

    await service.recordPayment("req_1", linkedInput());

    expect(stripe.findPaidPayment).toHaveBeenCalledWith("pi_old");
    expect(store.get("cs_old")).toEqual(linkedPayment());
  });

  it("keeps the invoice its receipt is found by", async () => {
    const { service, store } = setup({
      lookup: {
        status: "paid",
        payment: {
          ...stripeRecord,
          paymentId: "in_old",
          paymentIntentId: null,
          invoiceId: "in_old",
        },
      },
    });

    await service.recordPayment("req_1", linkedInput("in_old"));

    expect(store.get("in_old")).toMatchObject({
      invoiceId: "in_old",
      paymentIntentId: null,
      stripeReference: "in_old",
    });
  });

  it.each(["missing", "unpaid", "refunded", "no-receipt"] as const)(
    "refuses a Stripe payment that is %s",
    async (status) => {
      const { service, store } = setup({ lookup: { status } });

      await expect(
        refusalOf(service.recordPayment("req_1", linkedInput())),
      ).resolves.toBe(status);
      expect(store.has("cs_old")).toBe(false);
    },
  );

  it("refuses another customer's payment", async () => {
    const { service } = setup({
      lookup: {
        status: "paid",
        payment: { ...stripeRecord, customerId: "cus_other" },
      },
    });

    await expect(
      refusalOf(service.recordPayment("req_1", linkedInput())),
    ).resolves.toBe("other-customer");
  });

  it("refuses a payment without a customer for a client who has one", async () => {
    const { service } = setup({
      lookup: {
        status: "paid",
        payment: { ...stripeRecord, customerId: null },
      },
    });

    await expect(
      refusalOf(service.recordPayment("req_1", linkedInput())),
    ).resolves.toBe("other-customer");
  });

  it("checks a guest project against the customer it was billed as", async () => {
    const guest = aProjectRequest({ uid: null, stripeCustomerId: "cus_guest" });
    const { service, store } = setup({
      requests: [guest],
      lookup: {
        status: "paid",
        payment: { ...stripeRecord, customerId: "cus_guest" },
      },
    });

    await service.recordPayment("req_1", linkedInput());

    expect(store.get("cs_old")?.uid).toBeNull();
  });

  // Nothing to compare against, so any of the account's payments will do.
  it("links any customer's payment for a client with no Stripe customer", async () => {
    const { service, store } = setup({
      users: [ada({ stripeCustomerId: null })],
      lookup: {
        status: "paid",
        payment: { ...stripeRecord, customerId: "cus_unknown" },
      },
    });

    await service.recordPayment("req_1", linkedInput());

    expect(store.has("cs_old")).toBe(true);
  });

  it("refuses a Stripe payment already in the app", async () => {
    const { service, store } = setup({
      stored: [linkedPayment({ id: "cs_old", projectRequestId: "req_9" })],
    });

    await expect(
      refusalOf(service.recordPayment("req_1", linkedInput())),
    ).resolves.toBe("taken");
    expect(store.get("cs_old")?.projectRequestId).toBe("req_9");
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

  it("links a recorded payment to Stripe, moving it to the webhook's id", async () => {
    const { service, store } = setup();

    await service.updatePayment(target, linkedInput());

    expect(store.has("pay_manual")).toBe(false);
    expect(store.get("cs_old")).toEqual(
      linkedPayment({ createdAt: new Date("2023-06-01T10:00:00.000Z") }),
    );
  });

  it("keeps a linked payment in place when its Stripe ID stays", async () => {
    const { service, store } = setup({ stored: [linkedPayment()] });

    await service.updatePayment(
      { ...target, paymentId: "cs_old" },
      { stripeReference: "pi_old", note: "Renamed" },
    );

    expect(store.get("cs_old")).toEqual(
      linkedPayment({ note: "Renamed", description: "Renamed" }),
    );
  });

  // So the Stripe payment can be linked to another one.
  it("moves an unlinked payment off the Stripe payment's id", async () => {
    const { service, store } = setup({ stored: [linkedPayment()] });

    const updated = await service.updatePayment(
      { ...target, paymentId: "cs_old" },
      input,
    );

    expect(store.has("cs_old")).toBe(false);
    expect(store.get(updated.id)).toMatchObject({
      paymentIntentId: null,
      invoiceId: null,
      amount: 150000,
      stripeReference: undefined,
    });
  });

  it("refuses a Stripe ID that's on another payment and changes nothing", async () => {
    const { service, store } = setup({
      stored: [aManualPayment(), stripePayment],
      lookup: {
        status: "paid",
        payment: { ...stripeRecord, paymentId: stripePayment.id },
      },
    });

    await expect(
      refusalOf(service.updatePayment(target, linkedInput())),
    ).resolves.toBe("taken");
    expect(store.get("pay_manual")).toEqual(aManualPayment());
  });

  it("leaves the payment as it was when Stripe refuses the ID", async () => {
    const { service, store } = setup({ lookup: { status: "unpaid" } });

    await expect(
      refusalOf(service.updatePayment(target, linkedInput())),
    ).resolves.toBe("unpaid");
    expect(store.get("pay_manual")).toEqual(aManualPayment());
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
