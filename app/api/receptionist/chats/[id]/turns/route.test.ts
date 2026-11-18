// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DemoChatAccessError,
  DemoMinutesSpentError,
} from "@/lib/services/demo-access-errors";
import { CallNotFoundError } from "@/lib/services/receptionist-errors";

type RunChatTurn = (turn: {
  credential: unknown;
  callId: string;
  utterance: string;
  clientKey: string;
  onText: (delta: string) => void;
}) => Promise<{ callEnded: boolean }>;

const chats = vi.hoisted(() => ({ runChatTurn: vi.fn<RunChatTurn>() }));
const getCurrentUser = vi.hoisted(() => vi.fn());

vi.mock("@/lib/services/demo-chat-service", () => ({
  getDemoChatService: () => chats,
}));
vi.mock("@/lib/auth/current-user", () => ({ getCurrentUser }));

const { POST } = await import("@/app/api/receptionist/chats/[id]/turns/route");

const siteOrigin = "http://localhost:3000";
const callId = "t".repeat(43);
const token = "k".repeat(43);

const turnRequest = ({
  id = callId,
  body = JSON.stringify({ utterance: "What do you build?", token }),
}: { id?: string; body?: string } = {}) =>
  POST(
    new Request(`${siteOrigin}/api/receptionist/chats/${id}/turns`, {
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
  getCurrentUser.mockResolvedValue(undefined);
  chats.runChatTurn.mockImplementation(async ({ onText }) => {
    onText("Websites and apps.");
    return { callEnded: false };
  });
});

describe("POST /api/receptionist/chats/[id]/turns", () => {
  it("streams the reply under the link token's grant", async () => {
    const response = await turnRequest();

    expect(response.status).toBe(200);
    expect(await response.text()).toBe(
      '{"type":"text","text":"Websites and apps."}\n{"type":"done","callEnded":false}\n',
    );
    expect(chats.runChatTurn).toHaveBeenCalledWith(
      expect.objectContaining({
        credential: { kind: "link", token },
        callId,
        utterance: "What do you build?",
        clientKey: "1.2.3.4",
      }),
    );
  });

  it("uses the session when there is no token", async () => {
    getCurrentUser.mockResolvedValue({ uid: "grace-uid", isAdmin: false });

    await turnRequest({ body: JSON.stringify({ utterance: "Hi" }) });

    expect(chats.runChatTurn).toHaveBeenCalledWith(
      expect.objectContaining({
        credential: { kind: "account", uid: "grace-uid" },
      }),
    );
  });

  it("answers 401 without a session or token", async () => {
    const response = await turnRequest({
      body: JSON.stringify({ utterance: "Hi" }),
    });

    expect(response.status).toBe(401);
    expect(chats.runChatTurn).not.toHaveBeenCalled();
  });

  it("answers with the grant check's status before streaming", async () => {
    chats.runChatTurn.mockRejectedValueOnce(new DemoChatAccessError());
    expect((await turnRequest()).status).toBe(403);

    chats.runChatTurn.mockRejectedValueOnce(new DemoMinutesSpentError());
    expect((await turnRequest()).status).toBe(409);

    chats.runChatTurn.mockRejectedValueOnce(new CallNotFoundError());
    expect((await turnRequest()).status).toBe(404);
  });

  it("rejects a malformed call id or an empty message", async () => {
    expect((await turnRequest({ id: "nope" })).status).toBe(404);
    expect(
      (await turnRequest({ body: JSON.stringify({ utterance: " ", token }) }))
        .status,
    ).toBe(400);
    expect(chats.runChatTurn).not.toHaveBeenCalled();
  });
});
