import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ChangeList } from "@/components/portal/change-list";
import type { SubmitWorkItem } from "@/components/work-items/work-item-form";
import type { WorkItem } from "@/lib/types/models";
import type { WorkItemBillingStates } from "@/lib/work-items/billing-state";
import { aWorkItem } from "@/tests/support/portal-fixtures";

const renderChangeList = ({
  items = [],
  billingStates,
}: {
  items?: readonly WorkItem[];
  billingStates?: WorkItemBillingStates;
} = {}) =>
  render(
    <ChangeList
      items={items}
      billingStates={billingStates}
      onAdd={vi.fn<SubmitWorkItem>()}
      onPreview={vi.fn()}
      onImport={vi.fn()}
    />,
  );

describe("ChangeList", () => {
  it("opens the feature form from Request a feature", async () => {
    const user = userEvent.setup();
    renderChangeList();

    await user.click(screen.getByRole("button", { name: "Request a feature" }));

    expect(
      screen.getByRole("dialog", { name: "Request a feature" }),
    ).toBeVisible();
  });

  it("opens the bug form from Report a bug", async () => {
    const user = userEvent.setup();
    renderChangeList();

    await user.click(screen.getByRole("button", { name: "Report a bug" }));

    expect(screen.getByRole("dialog", { name: "Report a bug" })).toBeVisible();
  });

  it("switches from the feature form to the sheet import", async () => {
    const user = userEvent.setup();
    renderChangeList();

    await user.click(screen.getByRole("button", { name: "Request a feature" }));
    await user.click(
      screen.getByRole("button", { name: "Bulk upload from a sheet" }),
    );

    expect(
      screen.queryByRole("dialog", { name: "Request a feature" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("dialog", { name: "Import a sheet" }),
    ).toBeVisible();
  });

  it("switches from the bug form to the sheet import", async () => {
    const user = userEvent.setup();
    renderChangeList();

    await user.click(screen.getByRole("button", { name: "Report a bug" }));
    await user.click(
      screen.getByRole("button", { name: "Bulk upload from a sheet" }),
    );

    expect(
      screen.getByRole("dialog", { name: "Import a sheet" }),
    ).toBeVisible();
  });

  it("offers the sheet import, and no download while the list is empty", () => {
    renderChangeList();

    expect(
      screen.getByRole("button", { name: "Import a sheet" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "About importing a sheet" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /download/i })).toBeNull();
  });

  it("links each billed change to the payment request it is on", () => {
    renderChangeList({
      items: [
        aWorkItem({ id: "wi_1", where: "Home + Services" }),
        aWorkItem({ id: "wi_2", where: "Contact form" }),
        aWorkItem({ id: "wi_3", where: "Footer" }),
      ],
      billingStates: new Map([
        ["wi_1", { status: "billed", paymentRequestId: "pr_1" }],
        ["wi_2", { status: "paid", paymentRequestId: "pr_0" }],
      ]),
    });

    const table = screen.getByRole("table", { name: "Your changes" });
    expect(
      within(table).getByRole("link", {
        name: "Awaiting payment: see the payment request for Home + Services",
      }),
    ).toHaveAttribute("href", "/portal/payments/pr_1");
    expect(
      within(table).getByRole("link", {
        name: "Paid: see the payment request for Contact form",
      }),
    ).toHaveAttribute("href", "/portal/payments/pr_0");
    expect(within(table).getAllByRole("link")).toHaveLength(2);
  });

  it("shows no billing on changes that aren't billed", () => {
    renderChangeList({ items: [aWorkItem()] });

    const table = screen.getByRole("table", { name: "Your changes" });
    expect(within(table).queryByRole("link")).not.toBeInTheDocument();
    expect(within(table).queryByText("Awaiting payment")).toBeNull();
  });
});
