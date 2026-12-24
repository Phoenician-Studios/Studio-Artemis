import { describe, expect, it, vi } from "vitest";
import { oneTimeItems } from "@/lib/content/price-list";
import {
  AgreementAlreadySignedError,
  AgreementChangedError,
  AgreementNotFoundError,
  AgreementNotReadyError,
} from "@/lib/services/agreement-errors";
import { createAgreementService } from "@/lib/services/agreement-service";
import type {
  Payment,
  PaymentRequest,
  ProjectRequest,
} from "@/lib/types/models";
import { aSignature, anAgreement } from "@/tests/support/agreement-fixtures";
import {
  buildProjectRequest,
  buildRequestPayment,
} from "@/tests/support/billing-fixtures";
import { aPaymentRequest } from "@/tests/support/portal-fixtures";

const now = new Date("2026-12-02T15:00:00.000Z");

const ownRequest = (overrides: Partial<ProjectRequest> = {}) =>
  buildProjectRequest({
    uid: "grace-uid",
    agreement: anAgreement(),
    ...overrides,
  });

const setup = ({
  stored = ownRequest(),
  payments = [],
  paymentRequests = [],
}: {
  stored?: ProjectRequest | null;
  payments?: Payment[];
  paymentRequests?: PaymentRequest[];
} = {}) => {
  const saved: { request?: ProjectRequest; paymentRequest?: PaymentRequest } =
    {};
  const service = createAgreementService({
    projectRequests: {
      findById: async () => stored ?? undefined,
      update: async (_id, change) => {
        saved.request = stored ? change(stored) : undefined;
        return saved.request;
      },
      updateWithPaymentRequest: async (_id, change) => {
        if (stored) Object.assign(saved, change(stored));
        return saved.request;
      },
    },
    payments: { listByProjectRequestId: vi.fn(async () => payments) },
    paymentRequests: {
      listByProjectRequestId: vi.fn(async () => paymentRequests),
    },
    now: () => now,
  });
  const readVersion = (request = ownRequest()) =>
    service.viewAgreement(request, request.agreement ?? anAgreement()).version;
  const signer = {
    uid: "grace-uid",
    email: "grace@example.com",
    name: "Grace Hopper",
    version: readVersion(),
  };
  return { service, saved, signer, readVersion };
};

describe("signing an agreement", () => {
  // The fixture was priced at $599, before the website went up.
  it("keeps the price it was made with when the price list changes", async () => {
    const { service, saved, signer } = setup();
    const [line] = anAgreement().oneTimeLines;
    expect(line?.amount).not.toBe(oneTimeItems.website.priceCents);

    const { document } = await service.sign("request-1", signer);

    expect(JSON.stringify(document)).toContain("The full $599 is due");
    expect(saved.paymentRequest?.amount).toBe(59_900);
  });

  it("stores the name, time and exact words, and asks for the payment", async () => {
    const { service, saved, signer } = setup();

    const signature = await service.sign("request-1", signer);

    expect(signature).toMatchObject({
      name: "Grace Hopper",
      email: "grace@example.com",
      uid: "grace-uid",
      signedAt: now,
    });
    expect(JSON.stringify(signature.document)).toContain("$599");
    expect(saved.request?.agreement?.signature).toEqual(signature);
    expect(saved.paymentRequest).toMatchObject({
      id: "agreement-request-1",
      amount: 59_900,
      status: "open",
    });
  });

  it.each([
    ["a payment", { payments: [buildRequestPayment({ status: "paid" })] }],
    ["an open request", { paymentRequests: [aPaymentRequest()] }],
  ])("doesn't bill twice when there is already %s", async (_case, billing) => {
    const { service, saved, signer } = setup(billing);

    await service.sign("request-1", signer);

    expect(saved.request?.agreement?.signature).toBeDefined();
    expect(saved.paymentRequest).toBeUndefined();
  });

  it("still bills when earlier attempts came to nothing", async () => {
    const { service, saved, signer } = setup({
      payments: [buildRequestPayment({ status: "failed" })],
      paymentRequests: [aPaymentRequest({ status: "canceled" })],
    });

    await service.sign("request-1", signer);

    expect(saved.paymentRequest).toBeDefined();
  });

  it.each([
    [
      "another client's project",
      ownRequest({ uid: "someone-else" }),
      AgreementNotFoundError,
    ],
    [
      "a project without one",
      ownRequest({ agreement: undefined }),
      AgreementNotFoundError,
    ],
    ["a missing project", null, AgreementNotFoundError],
    [
      "one still waiting for its price",
      ownRequest({ agreement: anAgreement({ needsFinalPrice: true }) }),
      AgreementNotReadyError,
    ],
    [
      "one already signed",
      ownRequest({ agreement: anAgreement({ signature: aSignature() }) }),
      AgreementAlreadySignedError,
    ],
    [
      "one whose price changed since it was read",
      ownRequest({
        agreement: anAgreement({
          oneTimeLines: [{ name: "Marketing website", amount: 69_900 }],
        }),
      }),
      AgreementChangedError,
    ],
  ])("refuses %s", async (_case, stored, error) => {
    const { service, saved, signer } = setup({ stored });

    await expect(service.sign("request-1", signer)).rejects.toBeInstanceOf(
      error,
    );
    expect(saved).toEqual({});
  });
});

describe("viewing an agreement", () => {
  it("shows the signed words, not today's", () => {
    const { service } = setup();
    const agreement = anAgreement({ signature: aSignature() });

    const view = service.viewAgreement(ownRequest({ agreement }), agreement);

    expect(view.state).toBe("signed");
    expect(view.document).toEqual(aSignature().document);
  });
});

describe("confirming prices", () => {
  const prices = {
    oneTime: [{ amount: 65_000 }],
    monthly: [{ amount: 900 }],
  };

  it("sets every amount and restarts the 30 days", async () => {
    const { service, saved } = setup({
      stored: ownRequest({ agreement: anAgreement({ needsFinalPrice: true }) }),
    });

    await service.confirmPrices("request-1", prices);

    expect(saved.request?.agreement).toMatchObject({
      oneTimeLines: [{ name: "Marketing website", amount: 65_000 }],
      needsFinalPrice: false,
      pricedAt: now,
    });
  });

  it("refuses prices that don't cover every line", async () => {
    const { service, saved } = setup();

    await expect(
      service.confirmPrices("request-1", { ...prices, monthly: [] }),
    ).rejects.toBeInstanceOf(AgreementChangedError);
    expect(saved).toEqual({});
  });

  it("can't change a signed one", async () => {
    const { service } = setup({
      stored: ownRequest({
        agreement: anAgreement({ signature: aSignature() }),
      }),
    });

    await expect(
      service.confirmPrices("request-1", prices),
    ).rejects.toBeInstanceOf(AgreementAlreadySignedError);
  });
});

describe("finding the signed copy", () => {
  const stored = ownRequest({
    agreement: anAgreement({ signature: aSignature() }),
  });

  it.each([
    ["its client", { uid: "grace-uid", isAdmin: false }, true],
    ["an admin", { uid: "admin", isAdmin: true }, true],
    ["another client", { uid: "ada", isAdmin: false }, false],
  ])("answers %s: %#", async (_case, reader, mayRead) => {
    const { service } = setup({ stored });

    const signature = await service.findSignature("request-1", reader);

    expect(signature !== undefined).toBe(mayRead);
  });
});
