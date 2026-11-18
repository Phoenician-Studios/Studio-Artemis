import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  VoiceCallPanel,
  VoiceCallPanelSkeleton,
} from "@/components/receptionist/voice-call-panel";
import { receptionistDemo } from "@/lib/content/receptionist-demo";

const callId = "p".repeat(43);

const routes: Record<string, () => Response> = {
  "/api/receptionist/calls": () =>
    new Response(JSON.stringify({ callId, greeting: "Hi, how can I help?" }), {
      status: 201,
    }),
  [`/api/receptionist/calls/${callId}/turns`]: () =>
    new Response(
      '{"type":"text","text":"Sure, I can book that."}\n{"type":"done","callEnded":false}\n',
    ),
  [`/api/receptionist/calls/${callId}/end`]: () =>
    new Response(
      JSON.stringify({
        summary: "Grace asked to book a call.",
        lead: {
          name: "Grace",
          email: "grace@example.com",
          need: "A website",
          preferredTime: "Friday",
          kind: "booking",
        },
      }),
    ),
};

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const route = routes[url];
      if (!route) throw new Error(`No fake for ${url}`);
      return route();
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("VoiceCallPanel", () => {
  it("says the demo is coming soon while it isn't available", () => {
    render(<VoiceCallPanel available={false} />);

    expect(screen.getByText(receptionistDemo.comingSoon)).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Start a call" }),
    ).not.toBeInTheDocument();
  });

  it("holds the panel's place without promising or ruling out a call", () => {
    render(<VoiceCallPanelSkeleton />);

    expect(
      screen.getByRole("heading", { name: receptionistDemo.panelTitle }),
    ).toBeVisible();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(
      screen.queryByText(receptionistDemo.comingSoon),
    ).not.toBeInTheDocument();
  });

  it("runs a typed call from greeting to summary", async () => {
    const user = userEvent.setup();
    render(<VoiceCallPanel available />);
    expect(screen.getByText(receptionistDemo.privacyNote)).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Start a call" }));

    const transcript = await screen.findByRole("log", {
      name: "Call transcript",
    });
    expect(transcript).toHaveTextContent("Hi, how can I help?");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Your turn. Type a message.",
    );

    await user.type(
      screen.getByLabelText("Your message"),
      "Book me a call{Enter}",
    );
    await within(transcript).findByText("Sure, I can book that.");

    await user.click(screen.getByRole("button", { name: "Hang up" }));

    expect(
      await screen.findByRole("heading", { name: "Call summary" }),
    ).toBeVisible();
    expect(screen.getByText("Discovery call requested")).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent("Call ended");
    expect(screen.getByRole("button", { name: "Call again" })).toBeVisible();
  });

  it("offers typing instead of talking", async () => {
    vi.stubGlobal(
      "SpeechRecognition",
      class {
        start = vi.fn();
        abort = vi.fn();
      },
    );
    const user = userEvent.setup();
    render(<VoiceCallPanel available />);
    await user.click(screen.getByRole("button", { name: "Start a call" }));
    expect(
      await screen.findByRole("button", { name: "Talk" }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Your message")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Type instead" }));

    expect(screen.getByLabelText("Your message")).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Talk" }),
    ).not.toBeInTheDocument();
  });
});
