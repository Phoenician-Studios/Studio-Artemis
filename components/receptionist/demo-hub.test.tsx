import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DemoHub } from "@/components/receptionist/demo-hub";
import { buildDemoGrant } from "@/tests/support/demo-access-fixtures";

const card = (name: string) => screen.getByRole("region", { name });

describe("DemoHub", () => {
  it("says when access ends and how many minutes are left", () => {
    render(<DemoHub grant={buildDemoGrant({ minutesUsed: 5 })} />);

    expect(
      screen.getByText("Available until Nov 25, 2026 · 25 of 30 minutes left"),
    ).toBeVisible();
  });

  it("holds a place for each unlocked demo until it ships", () => {
    render(<DemoHub grant={buildDemoGrant({ channels: ["phone", "chat"] })} />);

    expect(
      within(card("Chat demo")).getByText(/coming in the next update/),
    ).toBeVisible();
    expect(within(card("Chat demo")).getByText("Unlocked")).toBeVisible();
    expect(
      within(card("Phone demo")).getByText(/coming in a later update/),
    ).toBeVisible();
  });

  it("marks a demo the grant doesn't include", () => {
    render(<DemoHub grant={buildDemoGrant({ channels: ["chat"] })} />);

    expect(within(card("Phone demo")).getByText("Not included")).toBeVisible();
    expect(
      within(card("Phone demo")).queryByText(/coming/),
    ).not.toBeInTheDocument();
  });
});
