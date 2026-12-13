import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ProjectList } from "@/components/portal/project-list";
import { aProjectRequest } from "@/tests/support/portal-fixtures";

describe("ProjectList", () => {
  it("offers Start a project above the client's requests", () => {
    render(<ProjectList requests={[aProjectRequest({ id: "req_1" })]} />);

    expect(
      screen.getByRole("link", { name: "Start a project" }),
    ).toHaveAttribute("href", "/start-project");
    expect(screen.getByRole("link", { name: /Website/ })).toHaveAttribute(
      "href",
      "/portal/requests/req_1",
    );
  });

  it("leaves the button to the empty state when there are no requests", () => {
    render(<ProjectList requests={[]} />);

    expect(
      screen.getAllByRole("link", { name: "Start a project" }),
    ).toHaveLength(1);
    expect(screen.getByText("No requests yet")).toBeInTheDocument();
  });
});
