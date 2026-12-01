import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

const passwordReset = vi.hoisted(() => ({
  requestPasswordReset: vi.fn(async () => undefined),
}));

vi.mock("@/lib/auth/password-reset", () => passwordReset);

beforeEach(() => {
  vi.clearAllMocks();
});

const sentMessage =
  "If an account exists for that email, we've emailed a link to reset your password.";

const submitEmail = async (email: string) => {
  const user = userEvent.setup();
  if (email) await user.type(screen.getByLabelText("Email"), email);
  await user.click(screen.getByRole("button", { name: "Send reset link" }));
};

describe("ResetPasswordForm", () => {
  it("sends a reset link and says so without confirming the account", async () => {
    render(<ResetPasswordForm />);

    await submitEmail("ada@example.com");

    expect(passwordReset.requestPasswordReset).toHaveBeenCalledWith({
      email: "ada@example.com",
    });
    expect(await screen.findByRole("status")).toHaveTextContent(sentMessage);
  });

  it("checks the email before asking Firebase", async () => {
    render(<ResetPasswordForm />);

    await submitEmail("ada");

    expect(
      await screen.findByText("Enter a valid email address."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(passwordReset.requestPasswordReset).not.toHaveBeenCalled();
  });

  it("explains a failure that isn't about the account", async () => {
    passwordReset.requestPasswordReset.mockRejectedValueOnce(
      Object.assign(new Error("slow down"), { code: "auth/too-many-requests" }),
    );
    render(<ResetPasswordForm />);

    await submitEmail("ada@example.com");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Too many attempts. Wait a moment and try again.",
    );
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("shows the request is in progress", async () => {
    passwordReset.requestPasswordReset.mockReturnValueOnce(
      new Promise(() => {}),
    );
    render(<ResetPasswordForm />);

    await submitEmail("ada@example.com");

    const button = screen.getByRole("button", { name: "Sending…" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
  });
});
