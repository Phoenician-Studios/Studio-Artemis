// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { createRateLimiter } from "@/lib/services/rate-limiter";

const at = new Date("2026-12-29T10:00:00.000Z");

const setup = (name = "contact") => {
  const recordHit = vi.fn(async () => true);
  const limiter = createRateLimiter({
    rateLimits: { recordHit },
    name,
    limit: 2,
    windowMs: 1000,
    now: () => at,
  });
  return { limiter, recordHit };
};

describe("createRateLimiter", () => {
  it("records a hit with the limiter's own limit and window", async () => {
    const { limiter, recordHit } = setup();

    expect(await limiter.tryConsume("203.0.113.7")).toBe(true);
    expect(recordHit).toHaveBeenCalledWith({
      id: expect.stringMatching(/^contact-[0-9a-f]{64}$/),
      limit: 2,
      windowMs: 1000,
      at,
    });
  });

  it("refuses when the hit isn't recorded", async () => {
    const { limiter, recordHit } = setup();
    recordHit.mockResolvedValue(false);

    expect(await limiter.tryConsume("203.0.113.7")).toBe(false);
  });

  it("keeps clients and limiters apart", async () => {
    const contact = setup();
    const demo = setup("demo");
    await contact.limiter.tryConsume("a");
    await contact.limiter.tryConsume("b");
    await demo.limiter.tryConsume("a");

    const ids = [contact, demo].flatMap(({ recordHit }) =>
      recordHit.mock.calls.map((call) => JSON.stringify(call)),
    );
    expect(new Set(ids).size).toBe(3);
  });
});
