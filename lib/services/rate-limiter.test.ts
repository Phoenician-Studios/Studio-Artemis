import { describe, expect, it } from "vitest";
import { createInMemoryRateLimiter } from "@/lib/services/rate-limiter";

const createClock = (start = 0) => {
  let current = start;
  return {
    now: () => current,
    advance: (milliseconds: number) => {
      current += milliseconds;
    },
  };
};

describe("createInMemoryRateLimiter", () => {
  it("allows up to the limit within the window", async () => {
    const clock = createClock();
    const limiter = createInMemoryRateLimiter({
      limit: 2,
      windowMs: 1000,
      now: clock.now,
    });

    expect(await limiter.tryConsume("1.2.3.4")).toBe(true);
    expect(await limiter.tryConsume("1.2.3.4")).toBe(true);
    expect(await limiter.tryConsume("1.2.3.4")).toBe(false);
  });

  it("counts each key separately", async () => {
    const limiter = createInMemoryRateLimiter({ limit: 1, windowMs: 1000 });

    expect(await limiter.tryConsume("a")).toBe(true);
    expect(await limiter.tryConsume("b")).toBe(true);
    expect(await limiter.tryConsume("a")).toBe(false);
  });

  it("frees a slot once the oldest hit leaves the window", async () => {
    const clock = createClock();
    const limiter = createInMemoryRateLimiter({
      limit: 2,
      windowMs: 1000,
      now: clock.now,
    });

    await limiter.tryConsume("a");
    clock.advance(600);
    await limiter.tryConsume("a");
    expect(await limiter.tryConsume("a")).toBe(false);

    clock.advance(400);

    expect(await limiter.tryConsume("a")).toBe(true);
    expect(await limiter.tryConsume("a")).toBe(false);
  });

  it("does not count rejected attempts against the window", async () => {
    const clock = createClock();
    const limiter = createInMemoryRateLimiter({
      limit: 1,
      windowMs: 1000,
      now: clock.now,
    });

    await limiter.tryConsume("a");
    clock.advance(900);
    await limiter.tryConsume("a");
    clock.advance(100);

    expect(await limiter.tryConsume("a")).toBe(true);
  });

  it("forgets clients whose hits have all expired", async () => {
    const clock = createClock();
    const limiter = createInMemoryRateLimiter({
      limit: 5,
      windowMs: 1000,
      now: clock.now,
    });

    for (let client = 0; client < 100; client += 1) {
      await limiter.tryConsume(`client-${client}`);
    }
    expect(limiter.trackedClientCount()).toBe(100);

    clock.advance(1000);
    await limiter.tryConsume("newcomer");

    expect(limiter.trackedClientCount()).toBe(1);
  });
});
