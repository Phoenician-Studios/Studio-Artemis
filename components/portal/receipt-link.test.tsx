import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ReceiptLink } from "@/components/portal/receipt-link";

describe("ReceiptLink", () => {
  it("opens the payment's receipt in a new tab", () => {
    render(<ReceiptLink paymentId="pr_1" />);

    const link = screen.getByRole("link", { name: "Download receipt" });
    expect(link).toHaveAttribute("href", "/portal/payments/pr_1/receipt");
    expect(link).toHaveAttribute("target", "_blank");
  });
});
