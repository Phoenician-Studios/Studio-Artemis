import { describe, expect, it } from "vitest";
import { describePaymentRequest } from "@/lib/content/payment-requests";

const item = (description: string) => ({ description, amount: 100 });

describe("describePaymentRequest", () => {
  it("names a single service", () => {
    expect(describePaymentRequest([item("Homepage design")])).toBe(
      "Homepage design",
    );
  });

  it("names the first service and counts the rest", () => {
    expect(
      describePaymentRequest([item("Homepage design"), item("Hosting")]),
    ).toBe("Homepage design and 1 more service");
    expect(
      describePaymentRequest([
        item("Homepage design"),
        item("Hosting"),
        item("SEO"),
      ]),
    ).toBe("Homepage design and 2 more services");
  });
});
