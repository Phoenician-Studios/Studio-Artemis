import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DueSubscriptionRequests } from "@/components/portal/subscription-request-banner";
import { aSubscriptionRequest } from "@/tests/support/portal-fixtures";

vi.mock("@/lib/stripe/browser", () => ({ getStripeJs: () => null }));

describe("DueSubscriptionRequests", () => {
  it("announces each plan with its monthly amount before tax and a Start button", () => {
    const start = vi.fn();
    const startFor = vi.fn(() => start);
    render(
      <DueSubscriptionRequests
        requests={[aSubscriptionRequest({ id: "sr_1" })]}
        startFor={startFor}
      />,
    );

    const banner = screen.getByRole("region", {
      name: "Studio Artemis set up Website care for you at $49 a month, before tax.",
    });
    expect(within(banner).getByText(/^Sent /)).toBeInTheDocument();
    expect(
      within(banner).getByRole("button", { name: "Start subscription" }),
    ).toBeInTheDocument();
    expect(startFor).toHaveBeenCalledWith("sr_1");
  });

  it("renders nothing when no plan is waiting", () => {
    const { container } = render(
      <DueSubscriptionRequests requests={[]} startFor={vi.fn()} />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});
