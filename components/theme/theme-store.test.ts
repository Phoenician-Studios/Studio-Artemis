import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  restoreTheme,
  setTheme,
  storedTheme,
  useTheme,
} from "@/components/theme/theme-store";
import { themeStorageKey } from "@/lib/theme/theme";

const html = document.documentElement;

afterEach(() => {
  vi.restoreAllMocks();
  document.cookie = `${themeStorageKey}=; Path=/; Max-Age=0`;
  localStorage.clear();
  html.removeAttribute("data-theme");
  html.style.colorScheme = "";
});

describe("setTheme", () => {
  it("sets data-theme and color-scheme, and remembers the choice", () => {
    setTheme("light");

    expect(html.dataset.theme).toBe("light");
    expect(html.style.colorScheme).toBe("light");
    expect(document.cookie).toContain(`${themeStorageKey}=light`);
    expect(localStorage.getItem(themeStorageKey)).toBe("light");
  });

  it("switches every color at once, then lets transitions run again", () => {
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((frame) => {
      frames.push(frame);
      return frames.length;
    });

    const runNextFrame = () => frames.shift()?.(0);

    setTheme("light");
    expect(html).toHaveAttribute("data-theme-switching");

    runNextFrame();
    expect(html).toHaveAttribute("data-theme-switching");
    runNextFrame();
    expect(html).not.toHaveAttribute("data-theme-switching");
  });

  it("still sets the cookie when localStorage is blocked", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });

    expect(() => setTheme("light")).not.toThrow();
    expect(document.cookie).toContain(`${themeStorageKey}=light`);
  });
});

describe("storedTheme", () => {
  it("reads the cookie first, then localStorage, else dark", () => {
    expect(storedTheme()).toBe("dark");

    localStorage.setItem(themeStorageKey, "light");
    expect(storedTheme()).toBe("light");

    document.cookie = `${themeStorageKey}=dark; Path=/`;
    expect(storedTheme()).toBe("dark");
  });
});

describe("restoreTheme", () => {
  it("puts the stored choice back on <html>", () => {
    localStorage.setItem(themeStorageKey, "light");
    html.dataset.theme = "dark";

    restoreTheme();

    expect(html.dataset.theme).toBe("light");
    expect(html.style.colorScheme).toBe("light");
  });
});

describe("useTheme", () => {
  it("reads the theme the inline script set", () => {
    html.dataset.theme = "light";

    const { result } = renderHook(() => useTheme());

    expect(result.current).toBe("light");
  });

  it("is dark when <html> has no valid theme", () => {
    html.dataset.theme = "sepia";

    const { result } = renderHook(() => useTheme());

    expect(result.current).toBe("dark");
  });

  it("follows changes made through setTheme", () => {
    const { result } = renderHook(() => useTheme());

    act(() => setTheme("light"));

    expect(result.current).toBe("light");
  });

  it("follows a choice made in another tab and ignores invalid ones", () => {
    const { result } = renderHook(() => useTheme());
    const otherTab = (newValue: string) =>
      act(() => {
        window.dispatchEvent(
          new StorageEvent("storage", { key: themeStorageKey, newValue }),
        );
      });

    otherTab("light");
    expect(result.current).toBe("light");
    expect(html.dataset.theme).toBe("light");

    otherTab("blue");
    expect(result.current).toBe("light");
  });
});
