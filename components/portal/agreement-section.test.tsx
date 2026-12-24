import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AgreementSection } from "@/components/portal/agreement-section";
import type { SignAgreement } from "@/components/portal/sign-agreement-form";
import type { AgreementView } from "@/lib/services/agreement-service";
import { aSignature } from "@/tests/support/agreement-fixtures";
import { aPaymentRequest } from "@/tests/support/portal-fixtures";

const viewOf = (state: AgreementView["state"]): AgreementView => ({
  state,
  document: aSignature().document,
  version: "v1",
});

const renderReady = (
  onSign = vi.fn<SignAgreement>(async () => ({ status: "success" })),
) => {
  render(
    <AgreementSection
      requestId="request-1"
      view={viewOf("ready")}
      onSign={onSign}
    />,
  );
  return onSign;
};

const sign = () =>
  userEvent.click(screen.getByRole("button", { name: "Sign agreement" }));

describe("AgreementSection", () => {
  it("signs the words shown once the name and box are filled in", async () => {
    const onSign = renderReady();
    expect(
      screen.getByRole("region", { name: "Services Agreement" }),
    ).toHaveTextContent("These are the signed words.");

    await userEvent.type(
      screen.getByLabelText("Type your full name to sign"),
      "Grace Hopper",
    );
    await userEvent.click(screen.getByRole("checkbox"));
    await sign();

    expect(onSign).toHaveBeenCalledWith({
      name: "Grace Hopper",
      agreed: true,
      version: "v1",
    });
  });

  it("asks for the name, then the box, before signing", async () => {
    const onSign = renderReady();

    await sign();
    expect(screen.getByRole("alert")).toHaveTextContent("Type your full name.");
    await userEvent.type(
      screen.getByLabelText("Type your full name to sign"),
      "Grace Hopper",
    );
    await sign();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Tick the box to agree.",
    );
    expect(onSign).not.toHaveBeenCalled();
  });

  it.each([
    [
      "is refused",
      async () => ({ status: "error", message: "Changed." }) as const,
      "Changed.",
    ],
    [
      "never arrives",
      async () => Promise.reject(new Error("offline")),
      /couldn't save/,
    ],
  ])("explains when signing %s", async (_case, onSign, message) => {
    renderReady(vi.fn<SignAgreement>(onSign));

    await userEvent.type(
      screen.getByLabelText("Type your full name to sign"),
      "Grace Hopper",
    );
    await userEvent.click(screen.getByRole("checkbox"));
    await sign();

    expect(await screen.findByRole("alert")).toHaveTextContent(message);
  });

  it("holds signing until the final price is set", () => {
    render(
      <AgreementSection
        requestId="request-1"
        view={viewOf("needs-price")}
        onSign={vi.fn()}
      />,
    );

    expect(screen.getByText(/confirming your final price/)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Sign agreement" })).toBeNull();
  });

  it("offers the payment and a copy once signed", () => {
    render(
      <AgreementSection
        requestId="request-1"
        view={viewOf("signed")}
        signature={aSignature()}
        firstPayment={aPaymentRequest({ id: "pr_1", amount: 64_950 })}
        onSign={vi.fn()}
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent(
      "Signed electronically by Grace Hopper",
    );
    expect(
      screen.getByRole("link", { name: "Pay $649.50 to start" }),
    ).toHaveAttribute("href", "/portal/payments/pr_1");
    expect(
      screen.getByRole("link", { name: "Download your copy" }),
    ).toHaveAttribute("href", "/portal/requests/request-1/agreement");
    expect(screen.queryByRole("button", { name: "Sign agreement" })).toBeNull();
  });
});
