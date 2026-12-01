import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { PasswordInput } from "@/components/auth/password-input";

const renderPasswordInput = () =>
  render(
    <>
      <label htmlFor="password">Password</label>
      <PasswordInput id="password" defaultValue="correct horse" />
    </>,
  );

describe("PasswordInput", () => {
  it("hides the password by default", () => {
    renderPasswordInput();

    expect(screen.getByLabelText("Password")).toHaveAttribute(
      "type",
      "password",
    );
    expect(
      screen.getByRole("button", { name: "Show password" }),
    ).toHaveAttribute("aria-pressed", "false");
  });

  it("shows and hides the password from a toggle button", async () => {
    const user = userEvent.setup();
    renderPasswordInput();
    const toggle = screen.getByRole("button", { name: "Show password" });

    await user.click(toggle);
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "text");
    expect(toggle).toHaveAttribute("aria-pressed", "true");

    await user.click(toggle);
    expect(screen.getByLabelText("Password")).toHaveAttribute(
      "type",
      "password",
    );
    expect(toggle).toHaveAttribute("aria-pressed", "false");
  });

  it("never submits the surrounding form", () => {
    renderPasswordInput();

    expect(
      screen.getByRole("button", { name: "Show password" }),
    ).toHaveAttribute("type", "button");
  });
});
