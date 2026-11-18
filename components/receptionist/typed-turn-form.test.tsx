import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TypedTurnForm } from "@/components/receptionist/typed-turn-form";

describe("TypedTurnForm", () => {
  it("sends the typed message and clears the field", async () => {
    const user = userEvent.setup();
    const onSend = vi.fn();
    render(<TypedTurnForm disabled={false} onSend={onSend} />);

    await user.type(screen.getByLabelText("Your message"), "Book a call");
    await user.click(screen.getByRole("button", { name: "Send" }));

    expect(onSend).toHaveBeenCalledWith("Book a call");
    expect(screen.getByLabelText("Your message")).toHaveValue("");
  });

  it("won't send while the receptionist is replying", async () => {
    const user = userEvent.setup();
    const onSend = vi.fn();
    render(<TypedTurnForm disabled onSend={onSend} />);

    await user.type(screen.getByLabelText("Your message"), "Hello{Enter}");

    expect(onSend).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
  });
});
