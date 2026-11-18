import { render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { describe, expect, it } from "vitest";
import { PhoneDemo } from "@/components/receptionist/phone-demo";
import { buildDemoGrant } from "@/tests/support/demo-access-fixtures";

const renderPhoneDemo = (
  props: Partial<ComponentProps<typeof PhoneDemo>> = {},
) =>
  render(
    <PhoneDemo
      grant={buildDemoGrant({
        channels: ["phone"],
        phoneCode: "042137",
        minutesUsed: 5.4,
      })}
      phoneNumber="+15550102030"
      {...props}
    />,
  );

describe("PhoneDemo", () => {
  it("shows the number to call, the code and the minutes left", () => {
    renderPhoneDemo();

    expect(
      screen.getByRole("link", { name: /\+1 \(555\) 010-2030/ }),
    ).toHaveAttribute("href", "tel:+15550102030");
    expect(screen.getByText("042137")).toBeVisible();
    expect(screen.getByText("24 of 30")).toBeVisible();
    expect(screen.getByText(/don't keep your phone number/)).toBeVisible();
  });

  it("says the demo is coming soon until a number is set", () => {
    renderPhoneDemo({ phoneNumber: undefined });

    expect(screen.getByText(/almost ready/)).toBeVisible();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.queryByText("042137")).not.toBeInTheDocument();
  });

  it("hides the number and code once the minutes are spent", () => {
    renderPhoneDemo({
      grant: buildDemoGrant({
        channels: ["phone"],
        phoneCode: "042137",
        minutesUsed: 30,
      }),
    });

    expect(screen.getByText(/used all the minutes/)).toBeVisible();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.queryByText("042137")).not.toBeInTheDocument();
  });
});
