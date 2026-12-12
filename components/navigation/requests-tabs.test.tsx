import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RequestsTabs } from "@/components/navigation/requests-tabs";
import { adminRequestsTabHref, portalRequestsHref } from "@/lib/routes";

describe("RequestsTabs", () => {
  it("links each tab to the client Requests page", () => {
    render(<RequestsTabs current="projects" hrefFor={portalRequestsHref} />);

    expect(
      screen.getByRole("navigation", { name: "Request type" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Projects" })).toHaveAttribute(
      "href",
      "/portal/requests",
    );
    expect(
      screen.getByRole("link", { name: "Changes & bugs" }),
    ).toHaveAttribute("href", "/portal/requests?tab=changes");
  });

  it("links each tab to the admin home and marks the current one", () => {
    render(<RequestsTabs current="changes" hrefFor={adminRequestsTabHref} />);

    expect(
      screen.getByRole("link", { name: "Changes & bugs" }),
    ).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Projects" })).toHaveAttribute(
      "href",
      "/admin",
    );
    expect(screen.getByRole("link", { name: "Projects" })).not.toHaveAttribute(
      "aria-current",
    );
  });
});
