// @vitest-environment node
import type { BetaMessageStreamParams } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import { describe, expect, it, vi } from "vitest";
import {
  createConversationModel,
  type ModelTurn,
} from "@/lib/anthropic/conversation-model";

const finalTurn: ModelTurn = {
  stop_reason: "end_turn",
  content: [{ type: "text", text: "Hello there.", citations: null }],
};

const fakeMessagesApi = (deltas: readonly string[] = []) => {
  const requests: BetaMessageStreamParams[] = [];
  const stream = vi.fn((body: BetaMessageStreamParams) => {
    requests.push(body);
    const listeners: ((delta: string) => void)[] = [];
    return {
      on: (_event: "text", listener: (delta: string) => void) => {
        listeners.push(listener);
      },
      finalMessage: async () => {
        for (const delta of deltas)
          listeners.forEach((listener) => listener(delta));
        return finalTurn;
      },
    };
  });
  return { api: { stream }, requests };
};

describe("createConversationModel", () => {
  it("streams text deltas and resolves with the final turn", async () => {
    const { api } = fakeMessagesApi(["Hello ", "there."]);
    const model = createConversationModel({
      messages: api,
      model: "claude-opus-5-5",
    });
    const onText = vi.fn();

    const turn = await model.run({
      system: "You are a receptionist.",
      messages: [{ role: "user", content: "Hi" }],
      maxTokens: 1000,
      onText,
    });

    expect(turn).toEqual(finalTurn);
    expect(onText.mock.calls).toEqual([["Hello "], ["there."]]);
  });

  it("asks for a fast, cached, fallback-protected reply", async () => {
    const { api, requests } = fakeMessagesApi();
    const model = createConversationModel({
      messages: api,
      model: "claude-opus-5-5",
    });

    await model.run({
      system: "You are a receptionist.",
      messages: [{ role: "user", content: "Hi" }],
      tools: [
        {
          name: "end_call",
          description: "Hang up.",
          input_schema: { type: "object", properties: {} },
        },
      ],
      maxTokens: 1000,
    });

    expect(requests[0]).toMatchObject({
      model: "claude-opus-5-5",
      max_tokens: 1000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" },
      system: [
        {
          type: "text",
          text: "You are a receptionist.",
          cache_control: { type: "ephemeral" },
        },
      ],
      messages: [{ role: "user", content: "Hi" }],
      tools: [expect.objectContaining({ name: "end_call" })],
    });
  });

  it("sends no tools when the request has none", async () => {
    const { api, requests } = fakeMessagesApi();
    const model = createConversationModel({ messages: api, model: "m" });

    await model.run({ system: "s", messages: [], maxTokens: 10 });

    expect(requests[0]).not.toHaveProperty("tools");
  });
});
