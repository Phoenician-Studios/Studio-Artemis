import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AdminAreaLink } from "@/components/app-shell/admin-area-link";
import { SidebarCloseContext } from "@/components/app-shell/use-app-sidebar";

describe("AdminAreaLink", () => {
  it("leads to the admin area and closes the mobile sidebar", async () => {
    const closeSidebar = vi.fn();
    const user = userEvent.setup();
    render(
      <SidebarCloseContext value={closeSidebar}>
        <AdminAreaLink />
      </SidebarCloseContext>,
    );

    const link = screen.getByRole("link", { name: "Admin" });
    expect(link).toHaveAttribute("href", "/admin");
    link.addEventListener("click", (event) => event.preventDefault());
    await user.click(link);

    expect(closeSidebar).toHaveBeenCalled();
  });
});
