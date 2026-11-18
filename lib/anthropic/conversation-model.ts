import "server-only";
import { AnthropicError } from "@anthropic-ai/sdk";
import type {
  BetaMessage,
  BetaMessageParam,
  BetaMessageStreamParams,
  BetaTool,
} from "@anthropic-ai/sdk/resources/beta/messages/messages";
import { getAnthropic, getReceptionistModelId } from "@/lib/anthropic/client";

// What the receptionist reads from a reply. Callers must check `stop_reason`
// before trusting `content`.
export type ModelTurn = Pick<BetaMessage, "content" | "stop_reason">;

type TextStream = {
  on: (event: "text", listener: (delta: string) => void) => unknown;
  finalMessage: () => Promise<ModelTurn>;
};

// The slice of the SDK this app uses, so tests can fake it.
export type BetaMessagesApi = {
  stream: (body: BetaMessageStreamParams) => TextStream;
};

export type ModelTurnRequest = {
  system: string;
  messages: BetaMessageParam[];
  tools?: readonly BetaTool[];
  maxTokens: number;
  onText?: (delta: string) => void;
};

export type ConversationModel = {
  run: (request: ModelTurnRequest) => Promise<ModelTurn>;
};

// On a policy decline the API re-runs the request on a fallback model chosen
// by the refusal category, inside the same call.
const refusalFallbackBeta = "server-side-fallback-2026-07-01";

type ConversationModelDependencies = {
  messages: BetaMessagesApi;
  model: string;
};

export const createConversationModel = ({
  messages,
  model,
}: ConversationModelDependencies): ConversationModel => {
  const run = ({
    system,
    messages: history,
    tools,
    maxTokens,
    onText,
  }: ModelTurnRequest) => {
    const stream = messages.stream({
      model,
      max_tokens: maxTokens,
      betas: [refusalFallbackBeta],
      fallbacks: "default",
      // A caller is waiting on the line, so speed beats depth here.
      output_config: { effort: "low" },
      // The prompt is the same for every call, so it is cached once and reused.
      system: [
        { type: "text", text: system, cache_control: { type: "ephemeral" } },
      ],
      messages: history,
      ...(tools && { tools: [...tools] }),
    });
    if (onText) stream.on("text", onText);
    return stream.finalMessage();
  };

  return { run };
};

export const getConversationModel = (): ConversationModel =>
  createConversationModel({
    messages: getAnthropic().beta.messages,
    model: getReceptionistModelId(),
  });

// Any failure from the SDK: API errors, timeouts and dropped connections.
export const isModelError = (error: unknown): boolean =>
  error instanceof AnthropicError;
