import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MenuToggleIcon } from "@/components/app-shell/menu-toggle-icon";

describe("MenuToggleIcon", () => {
  it("draws a hamburger while closed", () => {
    const { container } = render(<MenuToggleIcon isOpen={false} />);

    expect(container.firstChild).toHaveAttribute("data-state", "closed");
    expect(container.firstChild).toHaveAttribute("aria-hidden", "true");
  });

  it("morphs into a cross while open", () => {
    const { container } = render(<MenuToggleIcon isOpen />);

    expect(container.firstChild).toHaveAttribute("data-state", "open");
  });
});
