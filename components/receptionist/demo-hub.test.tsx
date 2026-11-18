import { render, screen, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";
import { DemoHub } from "@/components/receptionist/demo-hub";
import { buildDemoGrant } from "@/tests/support/demo-access-fixtures";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const card = (name: string) => screen.getByRole("region", { name });

const renderHub = (props: Partial<ComponentProps<typeof DemoHub>> = {}) =>
  render(<DemoHub grant={buildDemoGrant()} chatAvailable {...props} />);

describe("DemoHub", () => {
  it("says when access ends and how many minutes are left", () => {
    renderHub({ grant: buildDemoGrant({ minutesUsed: 5.4 }) });

    expect(
      screen.getByText("Available until Nov 25, 2026 · 24 of 30 minutes left"),
    ).toBeVisible();
  });

  it("says when less than a minute is left", () => {
    renderHub({ grant: buildDemoGrant({ minutesUsed: 29.5 }) });

    expect(screen.getByText(/less than 1 of 30 minutes left/)).toBeVisible();
  });

  it("opens the chat demo when it is unlocked", () => {
    renderHub({ grant: buildDemoGrant({ channels: ["phone", "chat"] }) });

    const chat = card("Chat demo");
    expect(within(chat).getByText("Unlocked")).toBeVisible();
    expect(
      within(chat).getByRole("button", { name: "Start a chat" }),
    ).toBeVisible();
  });

  it("shows the number and the grant's code when the phone demo is unlocked", () => {
    renderHub({
      grant: buildDemoGrant({ channels: ["phone"], phoneCode: "042137" }),
      phoneNumber: "+15550102030",
    });

    const phone = card("Phone demo");
    expect(within(phone).getByText("Unlocked")).toBeVisible();
    expect(
      within(phone).getByRole("link", { name: /\+1 \(555\) 010-2030/ }),
    ).toHaveAttribute("href", "tel:+15550102030");
    expect(within(phone).getByText("042137")).toBeVisible();
  });

  it("says the phone demo is coming soon until the number is live", () => {
    renderHub({
      grant: buildDemoGrant({ channels: ["phone"], phoneCode: "042137" }),
    });

    expect(within(card("Phone demo")).getByText(/almost ready/)).toBeVisible();
  });

  it("blocks a new chat once the minutes are spent", () => {
    renderHub({ grant: buildDemoGrant({ minutesUsed: 30 }) });

    expect(
      within(card("Chat demo")).getByText(/used all the minutes/),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Start a chat" }),
    ).not.toBeInTheDocument();
  });

  it("says the chat is coming soon while the receptionist is off", () => {
    renderHub({ chatAvailable: false });

    expect(within(card("Chat demo")).getByText(/almost ready/)).toBeVisible();
  });

  it("marks a demo the grant doesn't include", () => {
    renderHub({ grant: buildDemoGrant({ channels: ["chat"] }) });

    expect(within(card("Phone demo")).getByText("Not included")).toBeVisible();
    expect(
      within(card("Phone demo")).queryByText(/coming/),
    ).not.toBeInTheDocument();
  });
});
