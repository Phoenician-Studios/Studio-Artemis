import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AdminErrorBoundary from "@/app/admin/error";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("AdminErrorBoundary", () => {
  it("shows the shared error page with a way to retry", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    render(<AdminErrorBoundary error={new Error("boom")} retry={vi.fn()} />);

    expect(
      screen.getByRole("heading", { name: "We couldn't load this page" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Try again" }),
    ).toBeInTheDocument();
  });
});
