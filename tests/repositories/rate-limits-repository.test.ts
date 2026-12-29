import { beforeEach, describe, expect, it } from "vitest";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { createRateLimitsRepository } from "@/lib/repositories/rate-limits-repository";
import { clearFirestore } from "@/tests/support/emulator";

const db = getAdminFirestore();
const start = new Date("2026-12-29T10:00:00.000Z");

const hit = (id: string, afterMs = 0, limit = 2) =>
  createRateLimitsRepository(db).recordHit({
    id,
    limit,
    windowMs: 1000,
    at: new Date(start.getTime() + afterMs),
  });

const storedIds = async () =>
  (await db.collection("rateLimits").get()).docs.map(({ id }) => id);

beforeEach(clearFirestore);

describe("rate limits repository", () => {
  it("allows up to the limit, counted across server instances", async () => {
    // Each hit() builds its own repository, as each instance would.
    expect(await hit("a")).toBe(true);
    expect(await hit("a")).toBe(true);
    expect(await hit("a")).toBe(false);
    expect(await hit("b")).toBe(true);
  });

  it("frees a slot once the oldest hit leaves the window", async () => {
    await hit("a");
    await hit("a", 600);
    expect(await hit("a", 999)).toBe(false);

    expect(await hit("a", 1000)).toBe(true);
    expect(await hit("a", 1000)).toBe(false);
  });

  // Racing transactions lock the same document, so the emulator can take
  // seconds to settle them; see demo-chat-usage-repository.test.ts.
  it(
    "never lets racing requests past the limit",
    { timeout: 30_000 },
    async () => {
      const results = await Promise.allSettled([
        hit("a", 0, 1),
        hit("a", 0, 1),
        hit("a", 0, 1),
      ]);

      const allowed = results.filter(
        (result) => result.status === "fulfilled" && result.value,
      );
      expect(allowed).toHaveLength(1);
    },
  );

  it("clears expired documents when a new client arrives", async () => {
    await hit("old");
    await hit("current", 900);

    await hit("new", 1000);

    expect((await storedIds()).sort()).toEqual(["current", "new"]);
  });
});
