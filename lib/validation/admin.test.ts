import { describe, expect, it } from "vitest";
import {
  deliveryStatusSchema,
  requestIdSchema,
  requestStatusFilterSchema,
  requestStatusSchema,
} from "@/lib/validation/admin";

describe("requestStatusFilterSchema", () => {
  it("keeps a known status", () => {
    expect(requestStatusFilterSchema.parse("quoted")).toBe("quoted");
  });

  it.each([undefined, "", "archived", ["new", "won"]])(
    "shows every request for %j",
    (value) => {
      expect(requestStatusFilterSchema.parse(value)).toBeUndefined();
    },
  );
});

describe("requestStatusSchema", () => {
  it("accepts only the request statuses", () => {
    expect(requestStatusSchema.safeParse("won").success).toBe(true);
    expect(requestStatusSchema.safeParse("archived").success).toBe(false);
  });
});

describe("deliveryStatusSchema", () => {
  it("accepts only the delivery statuses", () => {
    expect(deliveryStatusSchema.safeParse("on_hold").success).toBe(true);
    expect(deliveryStatusSchema.safeParse("won").success).toBe(false);
  });
});

describe("requestIdSchema", () => {
  it("accepts a Firestore document id", () => {
    expect(requestIdSchema.safeParse("a1B2c3D4e5").success).toBe(true);
  });

  it.each(["", "a/b", ".", "..", "x".repeat(1501)])(
    "rejects %j, which isn't a document id",
    (id) => {
      expect(requestIdSchema.safeParse(id).success).toBe(false);
    },
  );
});
