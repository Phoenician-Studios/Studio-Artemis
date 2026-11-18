// @vitest-environment node
import { describe, expect, it } from "vitest";
import { formatPhoneNumber, telHref } from "@/lib/format/phone-number";

describe("formatPhoneNumber", () => {
  it("groups a North American number", () => {
    expect(formatPhoneNumber("+15550102030")).toBe("+1 (555) 010-2030");
  });

  it("keeps other countries in E.164 form", () => {
    expect(formatPhoneNumber("+447700900123")).toBe("+447700900123");
  });
});

describe("telHref", () => {
  it("dials the E.164 number", () => {
    expect(telHref("+15550102030")).toBe("tel:+15550102030");
  });
});
