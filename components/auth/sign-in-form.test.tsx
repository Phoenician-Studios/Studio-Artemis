import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SignInForm } from "@/components/auth/sign-in-form";

const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
const browserSession = vi.hoisted(() => ({
  signInWithPassword: vi.fn(async () => undefined),
  signInWithGoogle: vi.fn(async () => undefined),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
vi.mock("@/lib/auth/browser-session", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth/browser-session")>()),
  ...browserSession,
}));

beforeEach(() => {
  vi.clearAllMocks();
  window.history.replaceState(null, "", "/sign-in");
});

afterEach(() => {
  window.history.replaceState(null, "", "/");
});

const fillAndSubmit = async (email: string, password: string) => {
  const user = userEvent.setup();
  if (email) await user.type(screen.getByLabelText("Email"), email);
  if (password) await user.type(screen.getByLabelText("Password"), password);
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  return user;
};

describe("SignInForm", () => {
  it("signs in and goes to the portal", async () => {
    render(<SignInForm />);

    await fillAndSubmit("ada@example.com", "secret");

    expect(browserSession.signInWithPassword).toHaveBeenCalledWith({
      email: "ada@example.com",
      password: "secret",
    });
    expect(router.replace).toHaveBeenCalledWith("/portal");
    expect(router.refresh).toHaveBeenCalled();
  });

  // Next keeps recently visited pages alive and restores their state, so a
  // form left "pending" after signing in would come back unusable after
  // signing out.
  it("is ready to use again once the sign-in has finished", async () => {
    render(<SignInForm />);

    await fillAndSubmit("ada@example.com", "secret");

    expect(router.replace).toHaveBeenCalled();
    expect(
      await screen.findByRole("button", { name: "Sign in" }),
    ).toBeEnabled();
    expect(
      screen.getByRole("button", { name: /Continue with Google/ }),
    ).toBeEnabled();
  });

  it("returns to the page that asked for sign-in", async () => {
    window.history.replaceState(null, "", "/sign-in?next=%2Fportal%2Fbilling");
    render(<SignInForm />);

    await fillAndSubmit("ada@example.com", "secret");

    expect(router.replace).toHaveBeenCalledWith("/portal/billing");
  });

  it("offers a way back in for a forgotten password", () => {
    render(<SignInForm />);

    expect(
      screen.getByRole("link", { name: "Forgot password?" }),
    ).toHaveAttribute("href", "/reset-password");
  });

  it("keeps the page to return to on the way to a password reset", () => {
    window.history.replaceState(null, "", "/sign-in?next=%2Fportal%2Fbilling");
    render(<SignInForm />);

    expect(
      screen.getByRole("link", { name: "Forgot password?" }),
    ).toHaveAttribute("href", "/reset-password?next=%2Fportal%2Fbilling");
  });

  it("shows field errors without calling Firebase", async () => {
    render(<SignInForm />);

    await fillAndSubmit("ada", "");

    expect(
      await screen.findByText("Enter a valid email address."),
    ).toBeInTheDocument();
    expect(screen.getByText("Enter your password.")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(browserSession.signInWithPassword).not.toHaveBeenCalled();
  });

  it("explains a failed sign-in", async () => {
    browserSession.signInWithPassword.mockRejectedValueOnce(
      Object.assign(new Error("bad"), { code: "auth/invalid-credential" }),
    );
    render(<SignInForm />);

    await fillAndSubmit("ada@example.com", "wrong");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That email and password don't match.",
    );
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("shows the email sign-in is in progress on its own button", async () => {
    browserSession.signInWithPassword.mockReturnValueOnce(
      new Promise(() => {}),
    );
    render(<SignInForm />);

    await fillAndSubmit("ada@example.com", "secret");

    const submit = screen.getByRole("button", { name: "Signing in…" });
    expect(submit).toBeDisabled();
    expect(submit).toHaveAttribute("aria-busy", "true");
    expect(
      screen.getByRole("button", { name: "Continue with Google" }),
    ).toBeDisabled();
  });

  it("shows the Google sign-in is in progress on its own button", async () => {
    browserSession.signInWithGoogle.mockReturnValueOnce(new Promise(() => {}));
    const user = userEvent.setup();
    render(<SignInForm />);

    await user.click(
      screen.getByRole("button", { name: "Continue with Google" }),
    );

    expect(
      screen.getByRole("button", { name: "Connecting to Google…" }),
    ).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("button", { name: "Sign in" })).toBeDisabled();
  });

  it("signs in with Google", async () => {
    const user = userEvent.setup();
    render(<SignInForm />);

    await user.click(
      screen.getByRole("button", { name: "Continue with Google" }),
    );

    expect(browserSession.signInWithGoogle).toHaveBeenCalled();
    expect(router.replace).toHaveBeenCalledWith("/portal");
  });

  it("lets the visitor reveal the password they typed", async () => {
    const user = userEvent.setup();
    render(<SignInForm />);

    await user.click(screen.getByRole("button", { name: "Show password" }));

    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "text");
    expect(screen.getByLabelText("Password")).not.toHaveAccessibleDescription();
  });
});
