import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LiveTranscript } from "@/components/receptionist/live-transcript";

describe("LiveTranscript", () => {
  it("shows each line as a bubble, labelled by speaker for screen readers", () => {
    render(
      <LiveTranscript
        entries={[
          { role: "receptionist", text: "Hi, how can I help?" },
          { role: "caller", text: "Do you build apps?" },
        ]}
      />,
    );

    const log = screen.getByRole("log", { name: "Call transcript" });
    const lines = within(log).getAllByRole("listitem");
    expect(lines.map((line) => line.textContent)).toEqual([
      "Receptionist: Hi, how can I help?",
      "Caller: Do you build apps?",
    ]);
    expect(lines[0]).toHaveClass("self-end");
    expect(lines[1]).toHaveClass("self-start");
  });

  it("takes a label for other kinds of conversation", () => {
    render(<LiveTranscript entries={[]} label="Chat transcript" />);

    expect(screen.getByRole("log", { name: "Chat transcript" })).toBeVisible();
  });
});
