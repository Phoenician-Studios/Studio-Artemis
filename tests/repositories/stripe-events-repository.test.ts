import { beforeEach, describe, expect, it } from "vitest";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { createStripeEventsRepository } from "@/lib/repositories/stripe-events-repository";
import { clearFirestore } from "@/tests/support/emulator";

const stripeEvents = createStripeEventsRepository(getAdminFirestore());

beforeEach(clearFirestore);

describe("stripe events repository", () => {
  it("remembers which events were processed", async () => {
    expect(await stripeEvents.hasProcessed("evt_1")).toBe(false);

    await stripeEvents.markProcessed({
      id: "evt_1",
      type: "invoice.paid",
      processedAt: new Date("2026-11-01T00:00:00.000Z"),
    });

    expect(await stripeEvents.hasProcessed("evt_1")).toBe(true);
    expect(await stripeEvents.hasProcessed("evt_2")).toBe(false);
  });
});
