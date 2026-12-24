import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RequestSummary } from "@/components/admin/request-summary";
import { buildProjectRequest } from "@/tests/support/billing-fixtures";

const term = (name: string) =>
  screen.getByText(name, { selector: "dt" }).nextElementSibling;

describe("RequestSummary", () => {
  it("shows the contact details and the project picks", () => {
    render(
      <RequestSummary
        request={buildProjectRequest({ website: "https://navy.mil" })}
      />,
    );

    expect(
      screen.getByRole("link", { name: "grace@example.com" }),
    ).toHaveAttribute("href", "mailto:grace@example.com");
    expect(
      screen.getByRole("link", { name: "https://navy.mil" }),
    ).toHaveAttribute("href", "https://navy.mil");
    expect(term("Services")).toHaveTextContent("Web application");
    expect(term("Budget")).toHaveTextContent("$10k–25k");
    expect(term("Timeline")).toHaveTextContent("1–3 months");
    expect(term("Account")).toHaveTextContent("Guest");
    expect(term("Received")).toHaveTextContent("Oct 1, 2026");
    expect(screen.getByText("We need a new booking site.")).toBeVisible();
  });

  it("shows the calculator's price when the visitor asked for one", () => {
    const { rerender } = render(
      <RequestSummary
        request={buildProjectRequest({ estimate: "Total: $599 one time" })}
      />,
    );

    expect(screen.getByText("Total: $599 one time")).toBeVisible();

    rerender(<RequestSummary request={buildProjectRequest()} />);

    expect(screen.queryByText("Price from the calculator")).toBeNull();
  });

  it("shows a contact form message, with a phone number to tap", () => {
    render(
      <RequestSummary
        request={buildProjectRequest({
          phone: "256-555-0100",
          services: [],
          budget: undefined,
          timeline: undefined,
        })}
      />,
    );

    expect(screen.getByRole("link", { name: "256-555-0100" })).toHaveAttribute(
      "href",
      "tel:256-555-0100",
    );
    expect(term("Services")).toHaveTextContent("Not given");
    expect(screen.queryByText("Budget")).toBeNull();
    expect(screen.queryByText("Timeline")).toBeNull();
  });

  it("shows where the visitor came from", () => {
    const { rerender } = render(
      <RequestSummary
        request={buildProjectRequest({
          referralSource: "print",
          campaign: { source: "door-hanger" },
        })}
      />,
    );
    expect(term("Heard about us")).toHaveTextContent(
      "A flyer or business card",
    );
    expect(term("Campaign link")).toHaveTextContent("source door-hanger");

    // Requests from before the question was asked.
    rerender(<RequestSummary request={buildProjectRequest()} />);
    expect(term("Heard about us")).toHaveTextContent("Not given");
    expect(screen.queryByText("Campaign link")).toBeNull();
  });

  it("notes when the client has an account", () => {
    render(<RequestSummary request={buildProjectRequest({ uid: "uid-1" })} />);

    expect(term("Account")).toHaveTextContent("Signed in");
    expect(term("Website")).toHaveTextContent("Not given");
  });
});
