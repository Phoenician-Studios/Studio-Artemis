import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AgreementPanel } from "@/components/admin/agreement-panel";
import type { ConfirmAgreementPrices } from "@/components/admin/agreement-prices-dialog";
import { LinkAccountDialog } from "@/components/admin/link-account-dialog";
import type { Agreement } from "@/lib/types/models";
import { aSignature, anAgreement } from "@/tests/support/agreement-fixtures";

type PanelState = {
  agreement?: Agreement;
  state?: "ready" | "needs-price" | "signed";
  uid?: string | null;
  isSigningOpen?: boolean;
};

const renderPanel = ({
  agreement = anAgreement(),
  state = "ready",
  uid = "grace-uid",
  isSigningOpen = true,
}: PanelState = {}) => {
  const onConfirmPrices = vi.fn<ConfirmAgreementPrices>(async () => ({
    status: "success",
  }));
  render(
    <AgreementPanel
      request={{ id: "request-1", name: "Grace", uid }}
      agreement={agreement}
      view={{ state, document: aSignature().document, version: "v1" }}
      isSigningOpen={isSigningOpen}
      onConfirmPrices={onConfirmPrices}
    />,
  );
  return onConfirmPrices;
};

describe("AgreementPanel", () => {
  it.each<[string, PanelState, RegExp]>([
    ["waiting on the client", {}, /Waiting for Grace to sign/],
    ["waiting on an account", { uid: null }, /once Grace creates an account/],
    [
      'waiting on a "from" price',
      {
        state: "needs-price",
        agreement: anAgreement({ needsFinalPrice: true }),
      },
      /Set the final price/,
    ],
    ["out of date", { state: "needs-price" }, /over 30 days old/],
    ["switched off", { isSigningOpen: false }, /Online signing is off/],
    [
      "signed",
      {
        state: "signed",
        agreement: anAgreement({ signature: aSignature() }),
      },
      /Signed electronically by Grace Hopper/,
    ],
  ])("says when it is %s", (_case, state, text) => {
    renderPanel(state);

    expect(screen.getByText(text)).toBeVisible();
  });

  it("sets the final price of each line", async () => {
    const onConfirmPrices = renderPanel();

    await userEvent.click(
      screen.getByRole("button", { name: "Set final price" }),
    );
    const website = screen.getByLabelText("Marketing website (one time, USD)");
    expect(website).toHaveValue("599");
    await userEvent.clear(website);
    await userEvent.type(website, "650");
    await userEvent.click(
      screen.getByRole("button", { name: "Confirm price" }),
    );

    expect(onConfirmPrices).toHaveBeenCalledWith({
      oneTime: [{ amount: "650" }],
      monthly: [{ amount: "9" }],
    });
  });

  it("offers the signed copy instead of a price change", () => {
    renderPanel({
      state: "signed",
      agreement: anAgreement({ signature: aSignature() }),
    });

    expect(
      screen.getByRole("link", { name: "Download signed copy" }),
    ).toHaveAttribute("href", "/portal/requests/request-1/agreement");
    expect(
      screen.queryByRole("button", { name: "Set final price" }),
    ).toBeNull();
  });
});

describe("LinkAccountDialog", () => {
  it("links the request to the account the admin names", async () => {
    const onLink = vi.fn(async () => ({ status: "success" }) as const);
    render(<LinkAccountDialog clientName="Grace" onLink={onLink} />);

    await userEvent.click(
      screen.getByRole("button", { name: "Link to an account" }),
    );
    await userEvent.type(
      screen.getByLabelText("The account's email"),
      "grace@navy.example.com",
    );
    await userEvent.click(screen.getByRole("button", { name: "Link request" }));

    expect(onLink).toHaveBeenCalledWith({ email: "grace@navy.example.com" });
  });
});
