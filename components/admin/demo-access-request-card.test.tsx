import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  DemoAccessRequestCard,
  type DemoAccessActions,
} from "@/components/admin/demo-access-request-card";
import {
  buildDemoAccessRequest,
  buildDemoGrant,
} from "@/tests/support/demo-access-fixtures";

const now = new Date("2026-11-20T10:00:00.000Z");

const actions: DemoAccessActions = {
  unlockOnAccount: vi.fn(),
  createLink: vi.fn(),
  decline: vi.fn(),
  revoke: vi.fn(),
};

const card = () => screen.getByRole("article", { name: "Grace Hopper" });

describe("DemoAccessRequestCard", () => {
  it("shows who asked, for what, and how", () => {
    render(
      <DemoAccessRequestCard
        request={buildDemoAccessRequest()}
        grants={[]}
        now={now}
        actions={actions}
      />,
    );

    expect(within(card()).getByText("Pending")).toBeVisible();
    expect(
      within(card()).getByRole("link", { name: "grace@example.com" }),
    ).toHaveAttribute("href", "mailto:grace@example.com");
    expect(within(card()).getByText("Phone and Chat")).toBeVisible();
    expect(within(card()).getByText("Hopper Logistics")).toBeVisible();
    expect(within(card()).getByText("Request form")).toBeVisible();
    expect(
      within(card()).getByText("We get most calls after hours."),
    ).toBeVisible();
  });

  it("offers every way to answer a pending request", () => {
    render(
      <DemoAccessRequestCard
        request={buildDemoAccessRequest()}
        grants={[]}
        now={now}
        actions={actions}
      />,
    );

    expect(
      screen.getByRole("button", { name: "Unlock on account" }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Create link" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Decline" })).toBeVisible();
  });

  it("links a request made on a call to that call", () => {
    render(
      <DemoAccessRequestCard
        request={buildDemoAccessRequest({ callId: "c".repeat(43) })}
        grants={[]}
        now={now}
        actions={actions}
      />,
    );

    expect(
      screen.getByRole("link", { name: "Receptionist call" }),
    ).toHaveAttribute("href", `/admin/calls/${"c".repeat(43)}`);
  });

  it("lists each grant with its state, revocable while active", () => {
    render(
      <DemoAccessRequestCard
        request={buildDemoAccessRequest({ status: "granted" })}
        grants={[
          buildDemoGrant({ id: "active", phoneCode: "042137" }),
          buildDemoGrant({
            id: "revoked",
            mode: "link",
            uid: undefined,
            tokenHash: "a".repeat(64),
            revokedAt: now,
          }),
        ]}
        now={now}
        actions={actions}
      />,
    );

    const [active, revoked] = within(
      screen.getByRole("list", { name: "Access granted" }),
    ).getAllByRole("listitem");
    expect(active).toHaveTextContent("On their account");
    expect(active).toHaveTextContent("Expires Nov 25, 2026");
    expect(active).toHaveTextContent("Phone code 042137");
    expect(within(active!).getByText("Active")).toBeVisible();
    expect(
      within(active!).getByRole("button", { name: "Revoke" }),
    ).toBeVisible();
    expect(revoked).toHaveTextContent("Private link");
    expect(within(revoked!).getByText("Revoked")).toBeVisible();
    expect(
      within(revoked!).queryByRole("button", { name: "Revoke" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Decline" }),
    ).not.toBeInTheDocument();
  });
});
