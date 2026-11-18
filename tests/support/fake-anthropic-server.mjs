// A stand-in for api.anthropic.com during Playwright runs, so the receptionist
// demo works without an API key or network access. It answers the streamed
// Messages requests the receptionist makes with a small, predictable script:
// "book ... for <name>" books a discovery call, "bye" hangs up, and anything
// else gets a stock answer. Requests without tools are call summaries.
import { createServer } from "node:http";

const port = Number(process.env.FAKE_ANTHROPIC_PORT ?? 12112);
let nextId = 1;

const text = (value) => ({ type: "text", text: value });
const toolUse = (name, input) => ({
  type: "tool_use",
  id: `toolu_e2e_${nextId++}`,
  name,
  input,
});

const lastUserContent = (messages) => messages.at(-1)?.content;

const isToolResult = (content) =>
  Array.isArray(content) &&
  content.some((block) => block.type === "tool_result");

const callerNameIn = (utterance) =>
  /\bfor (.+?)[.!?]?$/i.exec(utterance)?.[1] ?? "E2E Caller";

const replyTo = ({ tools, messages }) => {
  if (!tools) {
    return {
      content: [
        text(
          "The caller asked about Studio Artemis and talked to the receptionist.",
        ),
      ],
      stopReason: "end_turn",
    };
  }

  const content = lastUserContent(messages);
  if (isToolResult(content)) {
    return {
      content: [
        text("You're all set. The team will confirm the time with you."),
      ],
      stopReason: "end_turn",
    };
  }

  const utterance = typeof content === "string" ? content : "";
  if (/\bbook\b/i.test(utterance)) {
    return {
      content: [
        text("Great, let me set that up."),
        toolUse("book_discovery_call", {
          name: callerNameIn(utterance),
          email: "caller@example.com",
          need: "A booking website",
          preferredTime: "Friday morning",
        }),
      ],
      stopReason: "tool_use",
    };
  }
  if (/\bbye\b/i.test(utterance)) {
    return {
      content: [text("Thanks for calling. Goodbye!"), toolUse("end_call", {})],
      stopReason: "tool_use",
    };
  }
  return {
    content: [
      text("We build websites, web apps and AI assistants. How can I help?"),
    ],
    stopReason: "end_turn",
  };
};

const sse = (type, data) =>
  `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;

// Streams text a few words at a time, like the real API.
const blockEvents = (block, index) => {
  if (block.type === "text") {
    const words = block.text.match(/\S+\s*/g) ?? [];
    return [
      sse("content_block_start", { index, content_block: text("") }),
      ...words.map((word) =>
        sse("content_block_delta", {
          index,
          delta: { type: "text_delta", text: word },
        }),
      ),
      sse("content_block_stop", { index }),
    ];
  }
  return [
    sse("content_block_start", {
      index,
      content_block: { ...block, input: {} },
    }),
    sse("content_block_delta", {
      index,
      delta: {
        type: "input_json_delta",
        partial_json: JSON.stringify(block.input),
      },
    }),
    sse("content_block_stop", { index }),
  ];
};

const streamReply = (response, request) => {
  const { content, stopReason } = replyTo(request);
  response.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
  });
  response.write(
    sse("message_start", {
      message: {
        id: `msg_e2e_${nextId++}`,
        type: "message",
        role: "assistant",
        model: request.model,
        content: [],
        stop_reason: null,
        stop_sequence: null,
        usage: { input_tokens: 100, output_tokens: 1 },
      },
    }),
  );
  content.flatMap(blockEvents).forEach((event) => response.write(event));
  response.write(
    sse("message_delta", {
      delta: { stop_reason: stopReason, stop_sequence: null },
      usage: { output_tokens: 20 },
    }),
  );
  response.end(sse("message_stop", {}));
};

const respondJson = (response, status, body) => {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
};

createServer((request, response) => {
  const path = new URL(request.url ?? "/", "http://localhost").pathname;
  const chunks = [];
  request.on("data", (chunk) => chunks.push(chunk));
  request.on("end", () => {
    if (path === "/health") return respondJson(response, 200, { ok: true });
    if (request.method === "POST" && path === "/v1/messages") {
      return streamReply(
        response,
        JSON.parse(Buffer.concat(chunks).toString()),
      );
    }
    respondJson(response, 404, {
      type: "error",
      error: { type: "not_found_error", message: `No fake for ${path}` },
    });
  });
}).listen(port, "127.0.0.1");
