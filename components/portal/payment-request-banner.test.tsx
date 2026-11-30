import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DuePaymentRequests } from "@/components/portal/payment-request-banner";
import { aPaymentRequest } from "@/tests/support/portal-fixtures";

vi.mock("@/lib/stripe/browser", () => ({ getStripeJs: () => null }));

describe("DuePaymentRequests", () => {
  it("announces each request with its amount, a Pay button and its page", () => {
    const pay = vi.fn();
    const payFor = vi.fn(() => pay);
    render(
      <DuePaymentRequests
        requests={[aPaymentRequest({ id: "pr_1" })]}
        payFor={payFor}
      />,
    );

    const banner = screen.getByRole("region", {
      name: "Studio Artemis requested $2,000 for Homepage design and 1 more service.",
    });
    expect(
      within(banner).getByRole("button", { name: "Pay $2,000" }),
    ).toBeInTheDocument();
    expect(
      within(banner).getByRole("link", { name: "View details" }),
    ).toHaveAttribute("href", "/portal/payments/pr_1");
    expect(payFor).toHaveBeenCalledWith("pr_1");
  });

  it("renders nothing when nothing is due", () => {
    const { container } = render(
      <DuePaymentRequests requests={[]} payFor={vi.fn()} />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});
