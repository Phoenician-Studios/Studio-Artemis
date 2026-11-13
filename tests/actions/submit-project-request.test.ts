import { beforeEach, describe, expect, it, vi } from "vitest";
import { submitProjectRequest } from "@/app/(intake)/start-project/actions";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { createProjectRequestsRepository } from "@/lib/repositories/project-requests-repository";
import { clearFirestore } from "@/tests/support/emulator";

let clientIp = "203.0.113.1";

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "cf-connecting-ip": clientIp }),
  // A guest: no session cookie.
  cookies: async () => ({ get: () => undefined, has: () => false }),
}));

const projectRequests = createProjectRequestsRepository(getAdminFirestore());

const input = {
  services: ["website", "ai-assistant"],
  budget: "5k-10k",
  timeline: "3-6-months",
  name: "Ada Lovelace",
  email: "ada@example.com",
  company: "Analytical Engines",
  website: "engines.example.com",
  problem: "Our phones ring all day and we miss bookings.",
  honeypot: "",
};

beforeEach(clearFirestore);

describe("submitProjectRequest on the emulator", () => {
  it("creates a new projectRequests document", async () => {
    clientIp = "203.0.113.1";

    expect(await submitProjectRequest(input)).toEqual({ status: "success" });

    const [stored] = await projectRequests.listAll();
    expect(stored).toEqual({
      id: expect.any(String),
      services: ["website", "ai-assistant"],
      budget: "5k-10k",
      timeline: "3-6-months",
      name: "Ada Lovelace",
      email: "ada@example.com",
      company: "Analytical Engines",
      website: "https://engines.example.com",
      problem: "Our phones ring all day and we miss bookings.",
      uid: null,
      status: "new",
      createdAt: expect.any(Date),
    });
  });

  it("stores nothing when the honeypot is filled", async () => {
    clientIp = "203.0.113.2";

    const result = await submitProjectRequest({ ...input, honeypot: "x" });

    expect(result).toEqual({ status: "success" });
    expect(await projectRequests.listAll()).toEqual([]);
  });

  it("stops a client after five requests in a row", async () => {
    clientIp = "203.0.113.3";

    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect((await submitProjectRequest(input)).status).toBe("success");
    }

    expect((await submitProjectRequest(input)).status).toBe("error");
    expect(await projectRequests.listAll()).toHaveLength(5);
  });
});
