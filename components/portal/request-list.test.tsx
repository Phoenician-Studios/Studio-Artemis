import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RequestList } from "@/components/portal/request-list";
import { aProjectRequest } from "@/tests/support/portal-fixtures";

describe("RequestList", () => {
  it("links each request to its detail page with its status", () => {
    render(
      <RequestList
        requests={[
          aProjectRequest({ id: "req_1", status: "contacted" }),
          aProjectRequest({
            id: "req_2",
            services: ["mobile-app"],
            status: "won",
          }),
          aProjectRequest({
            id: "req_3",
            title: "Google Analytics Setup",
            status: "won",
            deliveryStatus: "completed",
          }),
        ]}
      />,
    );

    const [first, second, third] = screen.getAllByRole("listitem");
    const firstLink = within(first).getByRole("link", {
      name: /Website, AI phone or chat assistant/,
    });
    expect(firstLink).toHaveAttribute("href", "/portal/requests/req_1");
    expect(within(first).getByText("In discussion")).toBeInTheDocument();
    expect(within(first).getByText("Oct 20, 2026")).toBeInTheDocument();
    expect(within(second).getByText("Mobile app")).toBeInTheDocument();
    // A won project shows its delivery status, in progress until one is set.
    expect(within(second).getByText("In progress")).toBeInTheDocument();
    expect(
      within(third).getByRole("link", { name: "Google Analytics Setup" }),
    ).toHaveAttribute("href", "/portal/requests/req_3");
    expect(within(third).getByText("Completed")).toBeInTheDocument();
  });

  it("invites the client to start a project when there are none", () => {
    render(<RequestList requests={[]} />);

    expect(
      screen.getByRole("heading", { name: "No requests yet" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Start a project" }),
    ).toHaveAttribute("href", "/start-project");
  });
});
