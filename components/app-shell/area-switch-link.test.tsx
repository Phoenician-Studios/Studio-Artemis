import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AreaSwitchLink } from "@/components/app-shell/area-switch-link";
import { SidebarCloseContext } from "@/components/app-shell/use-app-sidebar";

describe("AreaSwitchLink", () => {
  it.each([
    ["admin", "Admin", "/admin"],
    ["portal", "Client portal", "/portal"],
  ] as const)("leads to the %s area", (to, name, href) => {
    render(<AreaSwitchLink to={to} />);

    expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
  });

  it("closes the mobile sidebar when chosen", async () => {
    const closeSidebar = vi.fn();
    const user = userEvent.setup();
    render(
      <SidebarCloseContext value={closeSidebar}>
        <AreaSwitchLink to="admin" />
      </SidebarCloseContext>,
    );

    const link = screen.getByRole("link", { name: "Admin" });
    link.addEventListener("click", (event) => event.preventDefault());
    await user.click(link);

    expect(closeSidebar).toHaveBeenCalled();
  });
});
