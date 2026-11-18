// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DemoChatAccessError } from "@/lib/services/demo-access-errors";

const chats = vi.hoisted(() => ({ endChat: vi.fn() }));
const getCurrentUser = vi.hoisted(() => vi.fn());

vi.mock("@/lib/services/demo-chat-service", () => ({
  getDemoChatService: () => chats,
}));
vi.mock("@/lib/auth/current-user", () => ({ getCurrentUser }));

const { POST } = await import("@/app/api/receptionist/chats/[id]/end/route");

const siteOrigin = "http://localhost:3000";
const callId = "e".repeat(43);

const endRequest = ({
  id = callId,
  body,
}: { id?: string; body?: string } = {}) =>
  POST(
    new Request(`${siteOrigin}/api/receptionist/chats/${id}/end`, {
      method: "POST",
      headers: {
        origin: siteOrigin,
        "content-type": "application/json",
        "x-forwarded-for": "1.2.3.4",
      },
      body,
    }),
    { params: Promise.resolve({ id }) },
  );

beforeEach(() => {
  vi.clearAllMocks();
  getCurrentUser.mockResolvedValue({ uid: "grace-uid", isAdmin: false });
  chats.endChat.mockResolvedValue({ summary: "Asked about apps.", lead: null });
});

describe("POST /api/receptionist/chats/[id]/end", () => {
  it("ends the chat under the session's grant and returns its summary", async () => {
    const response = await endRequest();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      summary: "Asked about apps.",
      lead: null,
    });
    expect(chats.endChat).toHaveBeenCalledWith({
      credential: { kind: "account", uid: "grace-uid" },
      callId,
      clientKey: "1.2.3.4",
    });
  });

  it("answers 403 when the grant no longer allows chat", async () => {
    chats.endChat.mockRejectedValue(new DemoChatAccessError());

    expect((await endRequest()).status).toBe(403);
  });

  it("answers 401 without a session or token", async () => {
    getCurrentUser.mockResolvedValue(undefined);

    expect((await endRequest()).status).toBe(401);
    expect(chats.endChat).not.toHaveBeenCalled();
  });

  it("rejects a malformed call id", async () => {
    expect((await endRequest({ id: "nope" })).status).toBe(404);
  });
});
