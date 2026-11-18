import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { getServerEnv, type ServerEnv } from "@/lib/env";
import { AnthropicNotConfiguredError } from "@/lib/anthropic/errors";

let anthropic: Anthropic | undefined;

// End-to-end tests point the SDK at a local stand-in so no request reaches
// Anthropic. Ignored in production, where keys must only ever go to Anthropic.
export const anthropicBaseUrlOptions = ({
  NODE_ENV,
  ANTHROPIC_API_URL,
}: Pick<ServerEnv, "NODE_ENV" | "ANTHROPIC_API_URL">): { baseURL?: string } =>
  ANTHROPIC_API_URL && NODE_ENV !== "production"
    ? { baseURL: ANTHROPIC_API_URL }
    : {};

export const isAnthropicConfigured = (): boolean =>
  Boolean(getServerEnv().ANTHROPIC_API_KEY);

export const getReceptionistModelId = (): string =>
  getServerEnv().RECEPTIONIST_MODEL;

// Created lazily so `next build` and CI never need a key.
export const getAnthropic = (): Anthropic => {
  const env = getServerEnv();
  if (!env.ANTHROPIC_API_KEY) {
    throw new AnthropicNotConfiguredError("ANTHROPIC_API_KEY");
  }

  anthropic ??= new Anthropic({
    apiKey: env.ANTHROPIC_API_KEY,
    ...anthropicBaseUrlOptions(env),
  });
  return anthropic;
};
