import type { BetaTool } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import { z } from "zod";
import { requestFullDemoInputSchema } from "@/lib/validation/demo-access";
import {
  bookDiscoveryCallInputSchema,
  captureLeadInputSchema,
  endCallInputSchema,
} from "@/lib/validation/receptionist";

export class InvalidToolCallError extends Error {
  constructor(toolName: string, detail: string) {
    super(`Invalid call to ${toolName}: ${detail}`);
    this.name = "InvalidToolCallError";
  }
}

export type ReceptionistToolCall =
  | {
      name: "capture_lead";
      input: z.output<typeof captureLeadInputSchema>;
    }
  | {
      name: "book_discovery_call";
      input: z.output<typeof bookDiscoveryCallInputSchema>;
    }
  | {
      name: "request_full_demo";
      input: z.output<typeof requestFullDemoInputSchema>;
    }
  | { name: "end_call"; input: z.output<typeof endCallInputSchema> };

type ToolName = ReceptionistToolCall["name"];

const toolDefinitions = {
  capture_lead: {
    schema: captureLeadInputSchema,
    description:
      "Save the caller's contact details and what they need, so the Studio Artemis team can follow up. Use it once you have at least their name, what they need, and an email or phone number. Don't use it for a discovery call booking; use book_discovery_call instead.",
  },
  book_discovery_call: {
    schema: bookDiscoveryCallInputSchema,
    description:
      "Request a free discovery call with the Studio Artemis team at the time the caller prefers. It records a request only; the team confirms the time with the caller directly. Use it once you have their name, what they need, a preferred time, and an email or phone number.",
  },
  request_full_demo: {
    schema: requestFullDemoInputSchema,
    description:
      "Ask the Studio Artemis team for access to the full demo: the AI receptionist on a real phone number, as a text chat, or both. Use it once you have the caller's name, email address and which demos they want. The team reviews each request and sends access by email.",
  },
  end_call: {
    schema: endCallInputSchema,
    description:
      "Hang up. Use it only after you have said goodbye, when the caller is done or asks to end the call.",
  },
} as const satisfies Record<
  ToolName,
  { schema: z.ZodObject; description: string }
>;

const toInputSchema = (schema: z.ZodObject): BetaTool.InputSchema => {
  const { properties, required } = z.toJSONSchema(schema);
  return { type: "object", properties, required, additionalProperties: false };
};

// Built from the same zod schemas that validate the model's input on the way
// back, so the two can't drift.
export const receptionistTools: readonly BetaTool[] = Object.entries(
  toolDefinitions,
).map(([name, { schema, description }]) => ({
  name,
  description,
  input_schema: toInputSchema(schema),
}));

const describeIssues = (error: z.ZodError) =>
  error.issues
    .map(({ path, message }) => `${path.join(".") || "input"}: ${message}`)
    .join("; ");

const validate = <Output>(
  name: ToolName,
  schema: z.ZodType<Output>,
  input: unknown,
): Output => {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    throw new InvalidToolCallError(name, describeIssues(parsed.error));
  }
  return parsed.data;
};

export const parseToolCall = (
  name: string,
  input: unknown,
): ReceptionistToolCall => {
  switch (name) {
    case "capture_lead":
      return { name, input: validate(name, captureLeadInputSchema, input) };
    case "book_discovery_call":
      return {
        name,
        input: validate(name, bookDiscoveryCallInputSchema, input),
      };
    case "request_full_demo":
      return {
        name,
        input: validate(name, requestFullDemoInputSchema, input),
      };
    case "end_call":
      return { name, input: validate(name, endCallInputSchema, input) };
    default:
      throw new InvalidToolCallError(name, "no such tool");
  }
};
