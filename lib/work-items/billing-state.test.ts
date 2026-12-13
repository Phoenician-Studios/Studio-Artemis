import { describe, expect, it } from "vitest";
import { workItemBillingStates } from "@/lib/work-items/billing-state";
import { aPaymentRequest } from "@/tests/support/portal-fixtures";

describe("workItemBillingStates", () => {
  it("marks items on an open or processing request as billed", () => {
    const states = workItemBillingStates([
      aPaymentRequest({ id: "pr_open", workItemIds: ["wi_1"] }),
      aPaymentRequest({
        id: "pr_processing",
        status: "processing",
        workItemIds: ["wi_2"],
      }),
    ]);

    expect(states.get("wi_1")).toEqual({
      status: "billed",
      paymentRequestId: "pr_open",
    });
    expect(states.get("wi_2")).toEqual({
      status: "billed",
      paymentRequestId: "pr_processing",
    });
  });

  it("marks items on a paid request as paid", () => {
    const states = workItemBillingStates([
      aPaymentRequest({ id: "pr_paid", status: "paid", workItemIds: ["wi_1"] }),
    ]);

    expect(states.get("wi_1")).toEqual({
      status: "paid",
      paymentRequestId: "pr_paid",
    });
  });

  it("ignores canceled requests, so their items can be billed again", () => {
    const states = workItemBillingStates([
      aPaymentRequest({ status: "canceled", workItemIds: ["wi_1"] }),
    ]);

    expect(states.get("wi_1")).toBeUndefined();
  });

  it("prefers a paid request over one still awaiting payment", () => {
    const states = workItemBillingStates([
      aPaymentRequest({ id: "pr_paid", status: "paid", workItemIds: ["wi_1"] }),
      aPaymentRequest({ id: "pr_open", workItemIds: ["wi_1"] }),
    ]);

    expect(states.get("wi_1")).toEqual({
      status: "paid",
      paymentRequestId: "pr_paid",
    });
  });

  it("has nothing for items no request bills", () => {
    const states = workItemBillingStates([aPaymentRequest()]);

    expect(states.size).toBe(0);
    expect(states.get("wi_1")).toBeUndefined();
  });
});
