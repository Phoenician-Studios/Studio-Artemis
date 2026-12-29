import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DemoRequestForm } from "@/components/receptionist/demo-request-form";
import type { ActionResult } from "@/lib/types/action-result";

const onSubmit = vi.fn<(input: unknown) => Promise<ActionResult>>();

const fillRequiredFields = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.type(screen.getByLabelText("Name"), "Grace Hopper");
  await user.type(screen.getByLabelText("Email"), "grace@example.com");
  await user.click(screen.getByRole("checkbox", { name: "Chat demo" }));
};

beforeEach(() => {
  onSubmit.mockReset();
  onSubmit.mockResolvedValue({ status: "success" });
});

describe("DemoRequestForm", () => {
  it("sends the request and thanks the visitor", async () => {
    const user = userEvent.setup();
    render(<DemoRequestForm onSubmit={onSubmit} />);

    await fillRequiredFields(user);
    await user.type(screen.getByLabelText("Company (optional)"), "Navy");
    await user.click(screen.getByRole("button", { name: "Request access" }));

    expect(onSubmit).toHaveBeenCalledWith({
      name: "Grace Hopper",
      email: "grace@example.com",
      company: "Navy",
      channels: ["chat"],
      note: "",
      honeypot: "",
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      /review your request/,
    );
    expect(
      screen.queryByRole("button", { name: "Request access" }),
    ).not.toBeInTheDocument();
  });

  it("points out what's missing without sending", async () => {
    const user = userEvent.setup();
    render(<DemoRequestForm onSubmit={onSubmit} />);

    await user.click(screen.getByRole("button", { name: "Request access" }));

    expect(screen.getByText("Enter your name.")).toBeVisible();
    expect(screen.getByText("Enter a valid email address.")).toBeVisible();
    expect(screen.getByText("Pick at least one demo.")).toBeVisible();
    expect(screen.getByLabelText("Name")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("sends both demos when both are picked", async () => {
    const user = userEvent.setup();
    render(<DemoRequestForm onSubmit={onSubmit} />);

    await fillRequiredFields(user);
    await user.click(screen.getByRole("checkbox", { name: "Phone demo" }));
    await user.click(screen.getByRole("button", { name: "Request access" }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ channels: ["phone", "chat"] }),
    );
  });

  it("keeps what was typed when the request can't be sent", async () => {
    onSubmit.mockRejectedValue(new TypeError("Failed to fetch"));
    const user = userEvent.setup();
    render(<DemoRequestForm onSubmit={onSubmit} />);

    await fillRequiredFields(user);
    await user.click(screen.getByRole("button", { name: "Request access" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/try again/);
    expect(screen.getByLabelText("Name")).toHaveValue("Grace Hopper");
  });

  it("shows the server's message when sending fails", async () => {
    onSubmit.mockResolvedValue({ status: "error", message: "Slow down." });
    const user = userEvent.setup();
    render(<DemoRequestForm onSubmit={onSubmit} />);

    await fillRequiredFields(user);
    await user.click(screen.getByRole("button", { name: "Request access" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Slow down.");
    expect(
      screen.getByRole("button", { name: "Request access" }),
    ).toBeEnabled();
  });
});
