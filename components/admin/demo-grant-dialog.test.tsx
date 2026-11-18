import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DemoGrantDialog } from "@/components/admin/demo-grant-dialog";
import type { ActionResult } from "@/lib/types/action-result";
import type { DemoGrantOutcome } from "@/lib/types/models";

type Grant = (form: unknown) => Promise<ActionResult<DemoGrantOutcome>>;

const requester = { name: "Grace Hopper", email: "grace@example.com" };

const renderDialog = (mode: "account" | "link", onGrant: Grant) => {
  const user = userEvent.setup();
  render(
    <DemoGrantDialog mode={mode} requester={requester} onGrant={onGrant} />,
  );
  return user;
};

describe("DemoGrantDialog", () => {
  it("unlocks the demo on the account with the default expiry and budget", async () => {
    const onGrant = vi.fn<Grant>(async () => ({
      status: "success",
      kind: "account",
      email: "grace@example.com",
    }));
    const user = renderDialog("account", onGrant);

    await user.click(screen.getByRole("button", { name: "Unlock on account" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("grace@example.com");
    await user.click(screen.getByRole("button", { name: "Unlock demo" }));

    expect(onGrant).toHaveBeenCalledWith({
      expiresInDays: "7",
      minutesBudget: "30",
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Unlocked on grace@example.com's account",
    );
  });

  it("shows the link once, with copy and email options", async () => {
    const onGrant = vi.fn<Grant>(async () => ({
      status: "success",
      kind: "link",
      url: "https://studioartemis.io/demo/abc",
      mailtoHref: "mailto:grace%40example.com?subject=Demo",
    }));
    const user = renderDialog("link", onGrant);

    await user.click(screen.getByRole("button", { name: "Create link" }));
    await user.clear(screen.getByLabelText("Expires after (days)"));
    await user.type(screen.getByLabelText("Expires after (days)"), "14");
    await user.click(screen.getByRole("button", { name: "Generate link" }));

    expect(onGrant).toHaveBeenCalledWith({
      expiresInDays: "14",
      minutesBudget: "30",
    });
    expect(await screen.findByLabelText("Demo link")).toHaveValue(
      "https://studioartemis.io/demo/abc",
    );
    expect(screen.getByRole("button", { name: "Copy link" })).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Email it to Grace Hopper" }),
    ).toHaveAttribute("href", "mailto:grace%40example.com?subject=Demo");
  });

  it("forgets the link once closed", async () => {
    const onGrant = vi.fn<Grant>(async () => ({
      status: "success",
      kind: "link",
      url: "https://studioartemis.io/demo/abc",
      mailtoHref: "mailto:grace%40example.com",
    }));
    const user = renderDialog("link", onGrant);
    await user.click(screen.getByRole("button", { name: "Create link" }));
    await user.click(screen.getByRole("button", { name: "Generate link" }));
    await user.click(await screen.findByRole("button", { name: "Done" }));

    await user.click(screen.getByRole("button", { name: "Create link" }));

    expect(screen.queryByLabelText("Demo link")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Generate link" })).toBeVisible();
  });

  it("shows why granting failed and keeps the form", async () => {
    const onGrant = vi.fn<Grant>(async () => ({
      status: "error",
      message: "No account uses grace@example.com yet.",
    }));
    const user = renderDialog("account", onGrant);

    await user.click(screen.getByRole("button", { name: "Unlock on account" }));
    await user.click(screen.getByRole("button", { name: "Unlock demo" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No account uses grace@example.com yet.",
    );
    expect(screen.getByRole("button", { name: "Unlock demo" })).toBeEnabled();
  });

  it("checks the numbers before granting", async () => {
    const onGrant = vi.fn<Grant>();
    const user = renderDialog("account", onGrant);

    await user.click(screen.getByRole("button", { name: "Unlock on account" }));
    await user.clear(screen.getByLabelText("Minutes budget"));
    await user.click(screen.getByRole("button", { name: "Unlock demo" }));

    expect(screen.getByText("Enter minutes from 1 to 600.")).toBeVisible();
    expect(onGrant).not.toHaveBeenCalled();
  });
});
