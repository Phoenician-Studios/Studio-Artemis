import type { FormEvent } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { WizardNav } from "@/components/intake/wizard-nav";

describe("WizardNav", () => {
  it("hides Back on the first step but keeps its space", () => {
    render(
      <WizardNav canGoBack={false} nextLabel="Continue" onBack={() => {}} />,
    );

    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
    expect(screen.getByText("Back")).toHaveClass("invisible");
  });

  it("goes back, and continues by submitting the form", async () => {
    const onBack = vi.fn();
    const onNext = vi.fn((event: FormEvent) => event.preventDefault());
    render(
      <form onSubmit={onNext}>
        <WizardNav canGoBack nextLabel="Send request" onBack={onBack} />
      </form>,
    );

    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    await userEvent.click(screen.getByRole("button", { name: "Send request" }));

    expect(onBack).toHaveBeenCalledOnce();
    expect(onNext).toHaveBeenCalledOnce();
  });

  it("disables both buttons while busy", () => {
    render(
      <WizardNav canGoBack nextLabel="Sending…" isBusy onBack={() => {}} />,
    );

    expect(screen.getByRole("button", { name: "Back" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Sending…" })).toBeDisabled();
  });
});
