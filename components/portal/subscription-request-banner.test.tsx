import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DueSubscriptionRequests } from "@/components/portal/subscription-request-banner";
import { aSubscriptionRequest } from "@/tests/support/portal-fixtures";

vi.mock("@/lib/stripe/browser", () => ({
  getStripeJs: () => Promise.resolve(null),
}));

// Fails, so the test never mounts Stripe's iframe.
const failingStart = () =>
  vi.fn(async () => ({ status: "error" as const, message: "Not now" }));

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

  it("turns on auto pay by default", async () => {
    const start = failingStart();
    render(
      <DueSubscriptionRequests
        requests={[aSubscriptionRequest()]}
        startFor={() => start}
      />,
    );

    expect(
      screen.getByRole("checkbox", { name: "Pay automatically each month" }),
    ).toBeChecked();
    await userEvent.click(
      screen.getByRole("button", { name: "Start subscription" }),
    );

    expect(start).toHaveBeenCalledWith(true);
  });

  it("starts the plan on emailed invoices when the client opts out", async () => {
    const start = failingStart();
    render(
      <DueSubscriptionRequests
        requests={[aSubscriptionRequest()]}
        startFor={() => start}
      />,
    );

    await userEvent.click(
      screen.getByRole("checkbox", { name: "Pay automatically each month" }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Start subscription" }),
    );

    expect(start).toHaveBeenCalledWith(false);
    expect(screen.getByText(/invoice by email each month/)).toBeInTheDocument();
  });

  it("renders nothing when no plan is waiting", () => {
    const { container } = render(
      <DueSubscriptionRequests requests={[]} startFor={vi.fn()} />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});
