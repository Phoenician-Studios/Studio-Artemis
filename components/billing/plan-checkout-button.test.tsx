import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PlanCheckoutButton } from "@/components/billing/plan-checkout-button";

const stripeJs = vi.hoisted(() => ({
  current: Promise.resolve(null) as Promise<null> | null,
}));

vi.mock("@/lib/stripe/browser", () => ({
  getStripeJs: () => stripeJs.current,
}));
vi.mock("@stripe/react-stripe-js", () => ({
  EmbeddedCheckoutProvider: ({
    options,
    children,
  }: {
    options: { clientSecret: string };
    children: ReactNode;
  }) => (
    <div data-testid="embedded-checkout">
      {options.clientSecret}
      {children}
    </div>
  ),
  EmbeddedCheckout: () => null,
}));

beforeEach(() => {
  stripeJs.current = Promise.resolve(null);
});

describe("PlanCheckoutButton", () => {
  it("opens embedded Checkout with the session's client secret", async () => {
    const checkout = vi
      .fn()
      .mockResolvedValue({ status: "success", clientSecret: "cs_1_secret" });
    render(
      <PlanCheckoutButton planName="Care Pro" checkout={checkout}>
        Subscribe
      </PlanCheckoutButton>,
    );

    await userEvent.click(screen.getByRole("button", { name: "Subscribe" }));

    expect(
      await screen.findByRole("dialog", { name: "Subscribe to Care Pro" }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("embedded-checkout")).toHaveTextContent(
      "cs_1_secret",
    );
  });

  it("shows the action's error and keeps Checkout closed", async () => {
    const checkout = vi
      .fn()
      .mockResolvedValue({ status: "error", message: "Already on this plan." });
    render(
      <PlanCheckoutButton planName="Care Pro" checkout={checkout}>
        Subscribe
      </PlanCheckoutButton>,
    );

    await userEvent.click(screen.getByRole("button", { name: "Subscribe" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Already on this plan.",
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("says payments are unavailable when Stripe.js isn't configured", async () => {
    stripeJs.current = null;
    const checkout = vi.fn();
    render(
      <PlanCheckoutButton planName="Care Pro" checkout={checkout}>
        Subscribe
      </PlanCheckoutButton>,
    );

    await userEvent.click(screen.getByRole("button", { name: "Subscribe" }));

    expect(screen.getByRole("alert")).toHaveTextContent(/aren't available/);
    expect(checkout).not.toHaveBeenCalled();
  });
});
