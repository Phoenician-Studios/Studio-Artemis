import { describe, expect, it } from "vitest";
import { isProjectDeletable } from "@/lib/project-requests/deletion";
import type { Agreement } from "@/lib/types/models";
import { aSignature, anAgreement } from "@/tests/support/agreement-fixtures";
import {
  aPayment,
  aPaymentRequest,
  aProjectRequest,
  aSubscription,
  aSubscriptionRequest,
} from "@/tests/support/portal-fixtures";

const noBilling = {
  request: aProjectRequest(),
  payments: [],
  paymentRequests: [],
  subscriptionRequests: [],
  plans: [],
};

describe("isProjectDeletable", () => {
  it("allows a project nothing is billed on", () => {
    expect(isProjectDeletable(noBilling)).toBe(true);
  });

  it("keeps a project once its agreement is signed", () => {
    const withAgreement = (agreement: Agreement) =>
      isProjectDeletable({
        ...noBilling,
        request: aProjectRequest({ agreement }),
      });

    expect(withAgreement(anAgreement())).toBe(true);
    expect(withAgreement(anAgreement({ signature: aSignature() }))).toBe(false);
  });

  // The admin deletes their own records first, so the project's history is
  // never dropped by accident.
  it("keeps a project with a payment the studio recorded", () => {
    expect(
      isProjectDeletable({
        ...noBilling,
        payments: [aPayment({ source: "manual" })],
      }),
    ).toBe(false);
  });

  it("allows a project whose requests were all canceled", () => {
    expect(
      isProjectDeletable({
        ...noBilling,
        paymentRequests: [aPaymentRequest({ status: "canceled" })],
        subscriptionRequests: [aSubscriptionRequest({ status: "canceled" })],
      }),
    ).toBe(true);
  });

  it.each(["open", "processing", "paid"] as const)(
    "keeps a project with a %s payment request",
    (status) => {
      expect(
        isProjectDeletable({
          ...noBilling,
          paymentRequests: [aPaymentRequest({ status })],
        }),
      ).toBe(false);
    },
  );

  it.each(["open", "processing", "paid"] as const)(
    "keeps a project with a %s plan request",
    (status) => {
      expect(
        isProjectDeletable({
          ...noBilling,
          subscriptionRequests: [aSubscriptionRequest({ status })],
        }),
      ).toBe(false);
    },
  );

  it("keeps a project with a payment or a monthly plan", () => {
    expect(isProjectDeletable({ ...noBilling, payments: [aPayment()] })).toBe(
      false,
    );
    expect(isProjectDeletable({ ...noBilling, plans: [aSubscription()] })).toBe(
      false,
    );
  });
});
