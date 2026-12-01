import { render } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ThemeScript } from "@/components/theme/theme-script";
import { themeStorageKey } from "@/lib/theme/theme";
import { themeScript } from "@/lib/theme/theme-script";

const html = document.documentElement;

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  html.removeAttribute("data-theme");
  html.style.colorScheme = "";
});

describe("ThemeScript", () => {
  it("server-renders the blocking script", () => {
    expect(renderToString(<ThemeScript />)).toBe(
      `<script>${themeScript}</script>`,
    );
  });

  it("renders an inert block on the client and applies the stored theme", () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    localStorage.setItem(themeStorageKey, "light");
    html.dataset.theme = "dark";

    const { container } = render(<ThemeScript />);

    expect(container.querySelector("script")).toHaveAttribute(
      "type",
      "application/json",
    );
    expect(consoleError).not.toHaveBeenCalled();
    expect(html.dataset.theme).toBe("light");
  });
});
