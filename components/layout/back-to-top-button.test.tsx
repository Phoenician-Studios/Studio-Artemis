import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BackToTopButton } from "@/components/layout/back-to-top-button";

const scrollPageTo = (scrollY: number) =>
  act(() => {
    vi.stubGlobal("scrollY", scrollY);
    window.dispatchEvent(new Event("scroll"));
  });

const stubReducedMotion = (matches: boolean) =>
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches })),
  );

const findButton = () => screen.queryByRole("button", { name: "Back to top" });

describe("BackToTopButton", () => {
  const scrollTo = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("innerHeight", 800);
    vi.stubGlobal("scrollY", 0);
    vi.stubGlobal("scrollTo", scrollTo);
    stubReducedMotion(false);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    scrollTo.mockClear();
  });

  it("shows only after more than one screen of scrolling", () => {
    render(<BackToTopButton />);
    expect(findButton()).not.toBeInTheDocument();

    scrollPageTo(800);
    expect(findButton()).not.toBeInTheDocument();

    scrollPageTo(801);
    expect(findButton()).toBeVisible();

    scrollPageTo(0);
    expect(findButton()).not.toBeInTheDocument();
  });

  it.each([
    ["smoothly", false, "smooth"],
    ["at once when motion is reduced", true, "instant"],
  ])("goes to the top %s", async (_, isReduced, behavior) => {
    stubReducedMotion(isReduced);
    render(<BackToTopButton />);
    scrollPageTo(2000);

    await userEvent.click(findButton()!);

    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior });
  });

  it("restarts keyboard navigation from the top of the page", async () => {
    render(<BackToTopButton />);
    scrollPageTo(2000);

    await userEvent.click(findButton()!);

    expect(findButton()).not.toHaveFocus();
    expect(document.body).not.toHaveAttribute("tabindex");
  });
});
