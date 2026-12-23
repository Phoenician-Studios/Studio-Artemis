import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RequestDetails } from "@/components/portal/request-details";
import { aProjectRequest } from "@/tests/support/portal-fixtures";

const term = (name: string) => screen.getByText(name).nextElementSibling;

describe("RequestDetails", () => {
  it("shows what the client asked for in readable labels", () => {
    render(<RequestDetails request={aProjectRequest({ status: "lost" })} />);

    expect(screen.getByText("Closed")).toBeInTheDocument();
    expect(term("Services")).toHaveTextContent(
      "Website, AI phone or chat assistant",
    );
    expect(term("Budget")).toHaveTextContent("$10k–25k");
    expect(term("Timeline")).toHaveTextContent("1–3 months");
    expect(term("Company")).toHaveTextContent("Analytical Engines");
    expect(term("Submitted")).toHaveTextContent("Oct 20, 2026");
    expect(term("Message")).toHaveTextContent(
      "Our booking form loses leads after hours.",
    );
    expect(
      screen.getByRole("link", { name: "https://engines.example.com" }),
    ).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("leaves out what a contact form message doesn't have", () => {
    render(
      <RequestDetails
        request={aProjectRequest({
          services: [],
          budget: undefined,
          timeline: undefined,
          company: undefined,
          estimate: "Total: $599 one time",
        })}
      />,
    );

    for (const name of ["Services", "Budget", "Timeline", "Company"]) {
      expect(screen.queryByText(name)).not.toBeInTheDocument();
    }
    expect(term("Price from the calculator")).toHaveTextContent(
      "Total: $599 one time",
    );
  });

  it("shows where a won project's work stands", () => {
    render(
      <RequestDetails
        request={aProjectRequest({ status: "won", deliveryStatus: "on_hold" })}
      />,
    );

    expect(screen.getByText("On hold")).toBeInTheDocument();
  });

  it("leaves out the website when none was given", () => {
    render(
      <RequestDetails request={aProjectRequest({ website: undefined })} />,
    );

    expect(screen.queryByText("Website")).not.toBeInTheDocument();
  });
});
