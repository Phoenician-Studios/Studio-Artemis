import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  CheckoutNotice,
  ReceiptUnavailableNotice,
  TestModeBanner,
} from "@/components/portal/billing-notices";

describe("TestModeBanner", () => {
  it("warns that no real money moves", () => {
    render(<TestModeBanner />);

    expect(screen.getByRole("note")).toHaveTextContent(
      "Test mode: payments use Stripe's sandbox and no real cards are charged.",
    );
  });
});

describe("CheckoutNotice", () => {
  it("thanks the client after a completed checkout", () => {
    render(<CheckoutNotice outcome="success" />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "Thanks! Your payment is processing and will show here shortly.",
    );
  });

  it("confirms nothing was charged after a canceled checkout", () => {
    render(<CheckoutNotice outcome="canceled" />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "Checkout canceled. You weren't charged.",
    );
  });
});

describe("ReceiptUnavailableNotice", () => {
  it("explains that the receipt isn't ready", () => {
    render(<ReceiptUnavailableNotice />);

    expect(screen.getByRole("status")).toHaveTextContent(
      /receipt isn't available yet/,
    );
  });
});
