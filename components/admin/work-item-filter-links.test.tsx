import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { WorkItemFilterLinks } from "@/components/admin/work-item-filter-links";

const clients = [
  { uid: "ada", name: "Ada Lovelace" },
  { uid: "grace", name: "Grace Hopper" },
];

const statusFilter = () =>
  screen.getByRole("navigation", { name: "Filter by status" });
const clientFilter = () =>
  screen.getByRole("navigation", { name: "Filter by client" });

describe("WorkItemFilterLinks", () => {
  it("starts on open items for every client", () => {
    render(
      <WorkItemFilterLinks current={{ status: "open" }} clients={clients} />,
    );

    expect(
      within(statusFilter()).getByRole("link", { name: "Open" }),
    ).toHaveAttribute("aria-current", "page");
    expect(
      within(statusFilter()).getByRole("link", { name: "Done" }),
    ).toHaveAttribute("href", "/admin?tab=changes&status=done");
    expect(
      within(clientFilter()).getByRole("link", { name: "All clients" }),
    ).toHaveAttribute("aria-current", "page");
    expect(
      within(clientFilter()).getByRole("link", { name: "Grace Hopper" }),
    ).toHaveAttribute("href", "/admin?tab=changes&client=grace");
  });

  it("keeps the other filter when switching one", () => {
    render(
      <WorkItemFilterLinks
        current={{ client: "ada", status: "blocked" }}
        clients={clients}
      />,
    );

    expect(
      within(statusFilter()).getByRole("link", { name: "All" }),
    ).toHaveAttribute("href", "/admin?tab=changes&client=ada&status=all");
    expect(
      within(clientFilter()).getByRole("link", { name: "Grace Hopper" }),
    ).toHaveAttribute("href", "/admin?tab=changes&client=grace&status=blocked");
    expect(
      within(clientFilter()).getByRole("link", { name: "All clients" }),
    ).toHaveAttribute("href", "/admin?tab=changes&status=blocked");
    expect(
      within(clientFilter()).getByRole("link", { name: "Ada Lovelace" }),
    ).toHaveAttribute("aria-current", "page");
  });
});
