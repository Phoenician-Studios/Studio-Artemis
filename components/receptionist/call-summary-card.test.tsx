import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CallSummaryCard } from "@/components/receptionist/call-summary-card";

const term = (name: string) =>
  screen.getByText(name, { selector: "dt" }).nextElementSibling;

describe("CallSummaryCard", () => {
  it("shows the summary and the booking that was requested", () => {
    render(
      <CallSummaryCard
        endedCall={{
          summary: "Grace wants a mobile app and a call on Friday.",
          lead: {
            name: "Grace Hopper",
            phone: "555-0100",
            need: "A mobile app",
            preferredTime: "Friday morning",
            kind: "booking",
          },
        }}
      />,
    );

    expect(screen.getByRole("heading", { name: "Call summary" })).toBeVisible();
    expect(
      screen.getByText("Grace wants a mobile app and a call on Friday."),
    ).toBeVisible();
    expect(term("Outcome")).toHaveTextContent("Discovery call requested");
    expect(term("Email")).toHaveTextContent("Not given");
    expect(term("Preferred time")).toHaveTextContent("Friday morning");
  });

  it("shows only the summary when nothing was taken", () => {
    render(
      <CallSummaryCard
        endedCall={{ summary: "A quick question.", lead: null }}
      />,
    );

    expect(screen.queryByText("Outcome")).not.toBeInTheDocument();
  });

  it("takes a title for other kinds of conversation", () => {
    render(
      <CallSummaryCard
        title="Chat summary"
        endedCall={{ summary: "Asked about apps.", lead: null }}
      />,
    );

    expect(screen.getByRole("region", { name: "Chat summary" })).toBeVisible();
  });
});
