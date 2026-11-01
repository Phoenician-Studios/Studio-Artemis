import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CopyLinkButton } from "@/components/admin/copy-link-button";

const url = "https://checkout.stripe.com/c/pay/cs_1";

describe("CopyLinkButton", () => {
  it("copies the link and confirms it", async () => {
    const user = userEvent.setup();
    render(<CopyLinkButton url={url} />);

    await user.click(screen.getByRole("button", { name: "Copy link" }));

    expect(await navigator.clipboard.readText()).toBe(url);
    expect(screen.getByRole("button", { name: "Copied" })).toBeInTheDocument();
  });

  it("asks for a manual copy when the clipboard is blocked", async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(
      new Error("NotAllowedError"),
    );
    render(<CopyLinkButton url={url} />);

    await user.click(screen.getByRole("button", { name: "Copy link" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Copy the link by hand",
    );
  });
});
