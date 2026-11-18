// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CallNotFoundError } from "@/lib/services/receptionist-errors";

const receptionist = vi.hoisted(() => ({ endCall: vi.fn() }));

vi.mock("@/lib/services/receptionist-service", () => ({
  getReceptionistService: () => receptionist,
}));

const { POST } = await import("@/app/api/receptionist/calls/[id]/end/route");

const siteOrigin = "http://localhost:3000";
const callId = "e".repeat(43);

const endRequest = ({ id = callId, origin = siteOrigin } = {}) =>
  POST(
    new Request(`${siteOrigin}/api/receptionist/calls/${id}/end`, {
      method: "POST",
      headers: { origin, "x-forwarded-for": "1.2.3.4" },
    }),
    { params: Promise.resolve({ id }) },
  );

beforeEach(() => {
  vi.clearAllMocks();
});

describe("POST /api/receptionist/calls/[id]/end", () => {
  it("returns the call's summary and lead", async () => {
    const ended = {
      summary: "Grace wants a booking site.",
      lead: { name: "Grace", need: "A booking site", kind: "lead" },
    };
    receptionist.endCall.mockResolvedValue(ended);

    const response = await endRequest();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(ended);
    expect(receptionist.endCall).toHaveBeenCalledWith({
      callId,
      clientKey: "1.2.3.4",
    });
  });

  it("answers 404 for a malformed or unknown call id", async () => {
    expect((await endRequest({ id: "../admin" })).status).toBe(404);

    receptionist.endCall.mockRejectedValue(new CallNotFoundError());
    expect((await endRequest()).status).toBe(404);
  });

  it("rejects a cross-site request", async () => {
    expect((await endRequest({ origin: "https://evil.example" })).status).toBe(
      403,
    );
  });
});
