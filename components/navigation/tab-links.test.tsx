import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TabLinks } from "@/components/navigation/tab-links";

const items = [
  { label: "Projects", href: "/list", current: false },
  { label: "Changes", href: "/list?tab=changes", current: true },
];

describe("TabLinks", () => {
  it("links to each tab inside a named navigation", () => {
    render(<TabLinks label="Sections" items={items} />);

    const nav = screen.getByRole("navigation", { name: "Sections" });
    expect(nav).toBeVisible();
    expect(screen.getByRole("link", { name: "Projects" })).toHaveAttribute(
      "href",
      "/list",
    );
    expect(screen.getByRole("link", { name: "Changes" })).toHaveAttribute(
      "href",
      "/list?tab=changes",
    );
  });

  it("marks only the current tab as the page", () => {
    render(<TabLinks label="Sections" items={items} />);

    expect(screen.getByRole("link", { name: "Changes" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Projects" })).not.toHaveAttribute(
      "aria-current",
    );
  });
});
