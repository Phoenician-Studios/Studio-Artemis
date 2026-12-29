import { beforeEach, describe, expect, it, vi } from "vitest";
import { sendContactRequest } from "@/app/(marketing)/contact/actions";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { createProjectRequestsRepository } from "@/lib/repositories/project-requests-repository";
import { clearFirestore } from "@/tests/support/emulator";

let clientIp = "203.0.113.1";

const isBotRequest = vi.hoisted(() => vi.fn(async () => false));
vi.mock("@/lib/security/is-bot-request", () => ({ isBotRequest }));

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": clientIp }),
  // A guest: no session cookie.
  cookies: async () => ({ get: () => undefined, has: () => false }),
}));

// Run by Next.js after the response, which there is none of here.
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: vi.fn(),
}));

vi.mock("next/cache", () => ({ cacheLife: vi.fn() }));

const guestResult = { status: "success", isSignedIn: false, canSign: false };

const projectRequests = createProjectRequestsRepository(getAdminFirestore());

const input = {
  name: "Ada Lovelace",
  email: "ada@example.com",
  phone: "",
  message: "Our phones ring all day and we miss bookings.",
  honeypot: "",
};

beforeEach(clearFirestore);

describe("sendContactRequest on the emulator", () => {
  it("creates a new projectRequests document", async () => {
    clientIp = "203.0.113.1";

    expect(await sendContactRequest(input)).toEqual(guestResult);

    const [stored] = await projectRequests.listAll();
    expect(stored).toEqual({
      id: expect.any(String),
      services: [],
      name: "Ada Lovelace",
      email: "ada@example.com",
      problem: "Our phones ring all day and we miss bookings.",
      uid: null,
      status: "new",
      createdAt: expect.any(Date),
    });
  });

  it("stores where the visitor came from", async () => {
    clientIp = "203.0.113.4";
    const lead = { referralSource: "outreach", campaign: { source: "visit" } };

    await sendContactRequest({ ...input, ...lead });

    expect(await projectRequests.listAll()).toEqual([
      expect.objectContaining(lead),
    ]);
  });

  it("stores nothing when the honeypot is filled", async () => {
    clientIp = "203.0.113.2";

    const result = await sendContactRequest({ ...input, honeypot: "x" });

    expect(result).toEqual(guestResult);
    expect(await projectRequests.listAll()).toEqual([]);
  });

  it("stores nothing when BotID takes the sender for a bot", async () => {
    clientIp = "203.0.113.5";
    isBotRequest.mockResolvedValueOnce(true);

    expect(await sendContactRequest(input)).toEqual({
      status: "error",
      message: expect.stringMatching(/or email/),
    });
    expect(await projectRequests.listAll()).toEqual([]);
  });

  it("stops a client after five requests in a row", async () => {
    clientIp = "203.0.113.3";

    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect((await sendContactRequest(input)).status).toBe("success");
    }

    expect((await sendContactRequest(input)).status).toBe("error");
    expect(await projectRequests.listAll()).toHaveLength(5);
  });
});
