import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { themeStorageKey } from "@/lib/theme/theme";

const html = document.documentElement;
const option = (name: "Light" | "Dark") => screen.getByRole("radio", { name });

afterEach(() => {
  vi.restoreAllMocks();
  document.cookie = `${themeStorageKey}=; Path=/; Max-Age=0`;
  localStorage.clear();
  html.removeAttribute("data-theme");
  html.style.colorScheme = "";
});

describe("ThemeToggle", () => {
  it("is a radiogroup named Theme with Light and Dark, light checked by default", () => {
    render(<ThemeToggle />);

    const group = screen.getByRole("radiogroup", { name: "Theme" });
    expect(group).toContainElement(option("Dark"));
    expect(
      screen.getAllByRole("radio").map((radio) => radio.textContent),
    ).toEqual(["Light", "Dark"]);
    expect(option("Light")).toHaveAttribute("aria-checked", "true");
    expect(option("Dark")).toHaveAttribute("aria-checked", "false");
  });

  it("has one tab stop: the checked option", () => {
    render(<ThemeToggle />);

    expect(option("Light")).toHaveAttribute("tabindex", "0");
    expect(option("Dark")).toHaveAttribute("tabindex", "-1");
  });

  it("keeps the option names for screen readers when icon-only", () => {
    render(<ThemeToggle iconOnly />);

    expect(option("Dark")).toBeInTheDocument();
    expect(screen.getByText("Dark")).toHaveClass("sr-only");
    expect(option("Light").querySelector("svg")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
  });

  it("applies and remembers the clicked theme", async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);

    await user.click(option("Dark"));

    expect(html.dataset.theme).toBe("dark");
    expect(html.style.colorScheme).toBe("dark");
    expect(document.cookie).toContain(`${themeStorageKey}=dark`);
    expect(localStorage.getItem(themeStorageKey)).toBe("dark");
    expect(option("Dark")).toHaveAttribute("aria-checked", "true");
    expect(option("Dark")).toHaveAttribute("tabindex", "0");
  });

  it.each([
    ["ArrowRight", "Dark"],
    ["ArrowDown", "Dark"],
    ["ArrowLeft", "Dark"],
    ["ArrowUp", "Dark"],
    ["Home", "Light"],
    ["End", "Dark"],
  ] as const)("%s from Light selects and focuses %s", (key, expected) => {
    render(<ThemeToggle />);
    option("Light").focus();

    fireEvent.keyDown(option("Light"), { key });

    expect(option(expected)).toHaveAttribute("aria-checked", "true");
    expect(option(expected)).toHaveFocus();
    expect(html.dataset.theme).toBe(expected.toLowerCase());
  });

  it("wraps arrow keys in both directions and ignores other keys", () => {
    render(<ThemeToggle />);

    fireEvent.keyDown(option("Light"), { key: "ArrowRight" });
    expect(html.dataset.theme).toBe("dark");
    fireEvent.keyDown(option("Dark"), { key: "ArrowLeft" });
    expect(html.dataset.theme).toBe("light");
    fireEvent.keyDown(option("Light"), { key: "a" });
    expect(html.dataset.theme).toBe("light");
  });

  it("keeps every toggle on the page in step", async () => {
    const user = userEvent.setup();
    render(
      <>
        <ThemeToggle />
        <ThemeToggle iconOnly />
      </>,
    );

    const [first] = screen.getAllByRole("radio", { name: "Dark" });
    if (!first) throw new Error("No Dark option");
    await user.click(first);

    for (const radio of screen.getAllByRole("radio", { name: "Dark" })) {
      expect(radio).toHaveAttribute("aria-checked", "true");
    }
  });

  it("server-renders the light default so it hydrates without a mismatch", async () => {
    html.dataset.theme = "dark";
    const markup = renderToString(<ThemeToggle />);
    expect(markup).toMatch(/aria-checked="true"[^>]*>.*Light/);

    const { hydrateRoot } = await import("react-dom/client");
    const host = document.createElement("div");
    host.innerHTML = markup;
    document.body.append(host);
    const onRecoverableError = vi.fn();
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    const root = await act(async () =>
      hydrateRoot(host, <ThemeToggle />, { onRecoverableError }),
    );

    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
    expect(host.querySelector('[aria-checked="true"]')?.textContent).toBe(
      "Dark",
    );
    act(() => root.unmount());
    host.remove();
  });
});
