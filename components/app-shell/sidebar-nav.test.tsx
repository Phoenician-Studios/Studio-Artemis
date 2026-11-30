import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SidebarNav } from "@/components/app-shell/sidebar-nav";
import { SidebarCloseContext } from "@/components/app-shell/use-app-sidebar";
import { adminNavLinks, portalNavLinks } from "@/lib/site-config";

describe("SidebarNav", () => {
  it("is labelled by its visible heading", () => {
    render(<SidebarNav label="Portal" links={portalNavLinks} />);

    const nav = screen.getByRole("navigation", { name: "Portal" });
    expect(within(nav).getByText("Portal")).toBeVisible();
  });

  it("shows a count on a link that has something waiting", () => {
    render(
      <SidebarNav
        label="Portal"
        links={portalNavLinks}
        counts={{ "/portal/payments": 2, "/portal/requests": 0 }}
      />,
    );

    expect(
      screen.getByRole("link", { name: "Payments (2 due)" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Requests" })).toBeVisible();
  });

  it("keeps an exact link current only on its own page", () => {
    render(
      <SidebarNav
        label="Portal"
        links={portalNavLinks}
        pathname="/portal/requests/req_1"
      />,
    );

    expect(screen.getByRole("link", { name: "Requests" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Overview" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("keeps a section link current on its nested pages", () => {
    render(
      <SidebarNav
        label="Admin"
        links={adminNavLinks}
        pathname="/admin/requests/req_1"
      />,
    );

    expect(screen.getByRole("link", { name: "Requests" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Calls" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("marks nothing current while the path is unknown", () => {
    render(<SidebarNav label="Portal" links={portalNavLinks} />);

    expect(
      screen.queryByRole("link", { current: "page" }),
    ).not.toBeInTheDocument();
  });

  it("closes the sidebar when a link is chosen", async () => {
    const user = userEvent.setup();
    const closeSidebar = vi.fn();
    render(
      <SidebarCloseContext value={closeSidebar}>
        <SidebarNav label="Portal" links={portalNavLinks} />
      </SidebarCloseContext>,
    );

    await user.click(screen.getByRole("link", { name: "Billing" }));

    expect(closeSidebar).toHaveBeenCalledOnce();
  });
});
