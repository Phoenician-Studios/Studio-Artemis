import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { saveSignUpPrefill } from "@/lib/auth/sign-up-prefill";

const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
const browserSession = vi.hoisted(() => ({
  signUpWithPassword: vi.fn(async () => undefined),
  signInWithGoogle: vi.fn(async () => undefined),
}));

vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/lib/auth/browser-session", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth/browser-session")>()),
  ...browserSession,
}));

beforeEach(() => {
  vi.clearAllMocks();
  window.history.replaceState(null, "", "/sign-up");
});

describe("SignUpForm", () => {
  it("creates an account and waits for its email to be verified", async () => {
    const user = userEvent.setup();
    render(<SignUpForm />);

    await user.type(screen.getByLabelText("Name"), "Ada Lovelace");
    await user.type(screen.getByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), "correct horse");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(browserSession.signUpWithPassword).toHaveBeenCalledWith({
      name: "Ada Lovelace",
      email: "ada@example.com",
      password: "correct horse",
    });
    expect(router.replace).toHaveBeenCalledWith("/verify-email?next=%2Fportal");
  });

  it("starts with who just sent a message", () => {
    saveSignUpPrefill({ name: "Grace Hopper", email: "grace@example.com" });
    render(<SignUpForm />);

    expect(screen.getByLabelText("Name")).toHaveValue("Grace Hopper");
    expect(screen.getByLabelText("Email")).toHaveValue("grace@example.com");
  });

  it("keeps the page to return to while the email is verified", async () => {
    window.history.replaceState(null, "", "/sign-up?next=%2Fportal%2Fbilling");
    const user = userEvent.setup();
    render(<SignUpForm />);

    await user.type(screen.getByLabelText("Name"), "Ada Lovelace");
    await user.type(screen.getByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), "correct horse");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(router.replace).toHaveBeenCalledWith(
      "/verify-email?next=%2Fportal%2Fbilling",
    );
  });

  // Google has already verified the address, so there is nothing to wait for.
  it("goes straight to the portal after signing up with Google", async () => {
    const user = userEvent.setup();
    render(<SignUpForm />);

    await user.click(screen.getByRole("button", { name: /Google/ }));

    expect(browserSession.signInWithGoogle).toHaveBeenCalled();
    expect(router.replace).toHaveBeenCalledWith("/portal");
  });

  // Bots fill every field they find; people never see this one.
  it("creates no account when the hidden field is filled", async () => {
    const user = userEvent.setup();
    render(<SignUpForm />);

    await user.type(screen.getByLabelText("Name"), "JpfUxxccXBLcFjsm");
    await user.type(screen.getByLabelText("Email"), "bot@example.com");
    await user.type(screen.getByLabelText("Password"), "correct horse");
    await user.type(screen.getByLabelText("Fax number"), "555-0100");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(browserSession.signUpWithPassword).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("shows the account is being created on its button", async () => {
    browserSession.signUpWithPassword.mockReturnValueOnce(
      new Promise(() => {}),
    );
    const user = userEvent.setup();
    render(<SignUpForm />);

    await user.type(screen.getByLabelText("Name"), "Ada Lovelace");
    await user.type(screen.getByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), "correct horse");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(
      screen.getByRole("button", { name: "Creating account…" }),
    ).toHaveAttribute("aria-busy", "true");
  });

  it("asks for a longer password", async () => {
    const user = userEvent.setup();
    render(<SignUpForm />);

    await user.type(screen.getByLabelText("Name"), "Ada");
    await user.type(screen.getByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), "short");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(
      await screen.findByText("Use at least 8 characters."),
    ).toBeInTheDocument();
    expect(browserSession.signUpWithPassword).not.toHaveBeenCalled();
  });

  it("explains an email that is already registered", async () => {
    browserSession.signUpWithPassword.mockRejectedValueOnce(
      Object.assign(new Error("taken"), { code: "auth/email-already-in-use" }),
    );
    const user = userEvent.setup();
    render(<SignUpForm />);

    await user.type(screen.getByLabelText("Name"), "Ada");
    await user.type(screen.getByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), "correct horse");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "An account with this email already exists. Sign in instead.",
    );
  });

  it("states the password rule before the visitor submits", () => {
    render(<SignUpForm />);

    expect(screen.getByLabelText("Password")).toHaveAccessibleDescription(
      "At least 8 characters",
    );
  });

  it("keeps the rule alongside a password error", async () => {
    const user = userEvent.setup();
    render(<SignUpForm />);

    await user.type(screen.getByLabelText("Password"), "short");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    await screen.findByText("Use at least 8 characters.");
    expect(screen.getByLabelText("Password")).toHaveAccessibleDescription(
      "At least 8 characters Use at least 8 characters.",
    );
  });

  it("lets the visitor check the password they typed", async () => {
    const user = userEvent.setup();
    render(<SignUpForm />);

    await user.click(screen.getByRole("button", { name: "Show password" }));

    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "text");
  });
});
