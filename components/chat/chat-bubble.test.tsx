import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ChatBubble } from "@/components/chat/chat-bubble";

describe("ChatBubble", () => {
  it("puts the customer on the left and the assistant on the right", () => {
    render(
      <ol>
        <ChatBubble sender="customer">Hi!</ChatBubble>
        <ChatBubble sender="assistant">Hello.</ChatBubble>
      </ol>,
    );

    expect(screen.getByText("Hi!")).toHaveClass("self-start", "bg-secondary");
    expect(screen.getByText("Hello.")).toHaveClass("self-end", "bg-primary");
  });
});
