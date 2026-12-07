import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ResendVerificationForm } from "@/components/auth/resend-verification-form";

const clientAuth = vi.hoisted(() => ({
  sendVerificationEmail: vi.fn(async () => undefined),
}));

vi.mock("@/lib/auth/verification-email", () => clientAuth);

beforeEach(() => {
  vi.clearAllMocks();
});

const requestLink = async (password: string) => {
  const user = userEvent.setup();
  render(<ResendVerificationForm email="ada@example.com" />);
  await user.type(screen.getByLabelText("Password"), password);
  await user.click(screen.getByRole("button", { name: "Send a new link" }));
};

describe("ResendVerificationForm", () => {
  it("sends a new link to the signed-in address", async () => {
    await requestLink("correct horse");

    expect(clientAuth.sendVerificationEmail).toHaveBeenCalledWith({
      email: "ada@example.com",
      password: "correct horse",
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "We've sent a new link to ada@example.com.",
    );
  });

  it("asks for the password first", async () => {
    const user = userEvent.setup();
    render(<ResendVerificationForm email="ada@example.com" />);

    await user.click(screen.getByRole("button", { name: "Send a new link" }));

    expect(await screen.findByText("Enter your password.")).toBeInTheDocument();
    expect(clientAuth.sendVerificationEmail).not.toHaveBeenCalled();
  });

  it("explains a wrong password", async () => {
    clientAuth.sendVerificationEmail.mockRejectedValueOnce(
      Object.assign(new Error("nope"), { code: "auth/invalid-credential" }),
    );

    await requestLink("not the password");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That email and password don't match.",
    );
  });

  it("explains when links were asked for too often", async () => {
    clientAuth.sendVerificationEmail.mockRejectedValueOnce(
      Object.assign(new Error("slow"), { code: "auth/too-many-requests" }),
    );

    await requestLink("correct horse");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Too many attempts. Wait a moment and try again.",
    );
  });
});
