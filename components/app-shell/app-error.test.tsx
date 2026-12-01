import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/components/app-shell/app-error";

afterEach(() => {
  vi.restoreAllMocks();
});

const renderError = (error: unknown = new Error("Firestore is down")) => {
  const logError = vi.spyOn(console, "error").mockImplementation(() => {});
  const retry = vi.fn();
  render(<AppError error={error} retry={retry} />);
  return { logError, retry };
};

describe("AppError", () => {
  it("apologizes and lets the user try again", async () => {
    const { retry } = renderError();

    expect(
      screen.getByRole("heading", { name: "We couldn't load this page" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/hello@studioartemis\.io/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(retry).toHaveBeenCalledOnce();
  });

  it("logs what went wrong", () => {
    const error = new Error("Firestore is down");

    const { logError } = renderError(error);

    expect(logError).toHaveBeenCalledWith(error);
  });
});
