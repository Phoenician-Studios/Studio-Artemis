import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ChatDemo } from "@/components/receptionist/chat-demo";
import { chatDemo } from "@/lib/content/demo-access";

const refresh = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

const callId = "q".repeat(43);
const token = "t".repeat(43);

type Route = () => Response;

const defaultRoutes: Record<string, Route> = {
  "/api/receptionist/chats": () =>
    new Response(JSON.stringify({ callId, greeting: "Hi, how can I help?" }), {
      status: 201,
    }),
  [`/api/receptionist/chats/${callId}/turns`]: () =>
    new Response(
      '{"type":"text","text":"We build websites."}\n{"type":"done","callEnded":false}\n',
    ),
  [`/api/receptionist/chats/${callId}/end`]: () =>
    new Response(
      JSON.stringify({ summary: "Asked what we build.", lead: null }),
    ),
};

const stubApi = (overrides: Record<string, Route> = {}) => {
  const routes = { ...defaultRoutes, ...overrides };
  const fetch = vi.fn(async (url: string) => {
    const route = routes[url];
    if (!route) throw new Error(`No fake for ${url}`);
    return route();
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
};

const transcript = () => screen.getByRole("log", { name: "Chat transcript" });

beforeEach(() => {
  vi.clearAllMocks();
  stubApi();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ChatDemo", () => {
  it("says the chat is coming soon while the receptionist isn't available", () => {
    render(<ChatDemo available={false} hasMinutesLeft />);

    expect(screen.getByText(chatDemo.comingSoon)).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Start a chat" }),
    ).not.toBeInTheDocument();
  });

  it("can't start once the minutes are spent", () => {
    render(<ChatDemo available hasMinutesLeft={false} />);

    expect(screen.getByText(chatDemo.noMinutes)).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Start a chat" }),
    ).not.toBeInTheDocument();
  });

  it("chats, ends with a summary, then refreshes the minutes left", async () => {
    const user = userEvent.setup();
    const fetch = stubApi();
    render(<ChatDemo available hasMinutesLeft token={token} />);

    expect(screen.getByRole("status")).toHaveTextContent("Ready when you are");
    await user.click(screen.getByRole("button", { name: "Start a chat" }));
    await waitFor(() =>
      expect(transcript()).toHaveTextContent("Hi, how can I help?"),
    );
    expect(screen.getByRole("status")).toHaveTextContent("Online");

    await user.type(
      screen.getByLabelText("Your message"),
      "What do you build?",
    );
    await user.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() =>
      expect(transcript()).toHaveTextContent("We build websites."),
    );
    expect(fetch).toHaveBeenCalledWith(
      `/api/receptionist/chats/${callId}/turns`,
      expect.objectContaining({
        body: JSON.stringify({ utterance: "What do you build?", token }),
      }),
    );

    await user.click(screen.getByRole("button", { name: "End chat" }));
    const summary = await screen.findByRole("region", { name: "Chat summary" });
    expect(within(summary).getByText("Asked what we build.")).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent("Chat ended");
    expect(refresh).toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "New chat" }));
    expect(
      screen.getByRole("button", { name: "Start a chat" }),
    ).toBeInTheDocument();
  });

  it("shows why a chat couldn't start", async () => {
    const user = userEvent.setup();
    stubApi({
      "/api/receptionist/chats": () =>
        new Response(
          JSON.stringify({ error: "This chat demo isn't available." }),
          { status: 403 },
        ),
    });
    render(<ChatDemo available hasMinutesLeft />);

    await user.click(screen.getByRole("button", { name: "Start a chat" }));

    expect(
      await screen.findByText("This chat demo isn't available."),
    ).toBeVisible();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("keeps the last chat's summary when the refresh shows no minutes left", async () => {
    const user = userEvent.setup();
    const view = render(<ChatDemo available hasMinutesLeft />);

    await user.click(screen.getByRole("button", { name: "Start a chat" }));
    await waitFor(() => expect(transcript()).toBeVisible());
    await user.click(screen.getByRole("button", { name: "End chat" }));
    await screen.findByRole("region", { name: "Chat summary" });
    view.rerender(<ChatDemo available hasMinutesLeft={false} />);

    expect(screen.getByRole("region", { name: "Chat summary" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "New chat" }));
    expect(screen.getByText(chatDemo.noMinutes)).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Start a chat" }),
    ).not.toBeInTheDocument();
  });

  it("ends the chat when the minutes run out mid-chat", async () => {
    const user = userEvent.setup();
    stubApi({
      [`/api/receptionist/chats/${callId}/turns`]: () =>
        new Response(
          JSON.stringify({
            error: "This demo has used all its minutes. Ask us for more time.",
          }),
          { status: 409 },
        ),
    });
    render(<ChatDemo available hasMinutesLeft />);

    await user.click(screen.getByRole("button", { name: "Start a chat" }));
    await waitFor(() => expect(transcript()).toBeVisible());
    await user.type(screen.getByLabelText("Your message"), "Hello?");
    await user.click(screen.getByRole("button", { name: "Send" }));

    expect(
      await screen.findByRole("region", { name: "Chat summary" }),
    ).toBeVisible();
    expect(screen.getByText(/used all its minutes/)).toBeVisible();
  });
});
