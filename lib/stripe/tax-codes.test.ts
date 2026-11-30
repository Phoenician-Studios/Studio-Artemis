import { describe, expect, it } from "vitest";
import { serviceLineProductData, serviceTaxCode } from "@/lib/stripe/tax-codes";

describe("serviceLineProductData", () => {
  it("names the line and codes it as a service", () => {
    expect(serviceLineProductData("Discovery & UI/UX Design")).toEqual({
      name: "Discovery & UI/UX Design",
      tax_code: "txcd_20030000",
    });
  });

  it("never uses the generic electronic services code", () => {
    expect(serviceTaxCode).not.toBe("txcd_10000000");
  });
});
