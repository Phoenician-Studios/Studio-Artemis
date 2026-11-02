import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HeroHeadline } from "@/components/marketing/hero-headline";

const renderHeadline = () =>
  render(<HeroHeadline id="hero-heading" lead="We build" accent="the mark." />);

const wordDelays = (container: HTMLElement) =>
  Array.from(container.querySelectorAll<HTMLElement>("[data-hero-word]")).map(
    (word) => Number.parseInt(word.style.animationDelay, 10),
  );

describe("HeroHeadline", () => {
  it("reads as one heading made of the lead and the accent", () => {
    renderHeadline();

    expect(
      screen.getByRole("heading", { level: 1, name: "We build the mark." }),
    ).toHaveAttribute("id", "hero-heading");
  });

  it("staggers the words so they rise one after another", () => {
    const { container } = renderHeadline();

    const delays = wordDelays(container);

    expect(delays).toHaveLength(4);
    expect(delays).toEqual([...delays].sort((a, b) => a - b));
    expect(new Set(delays).size).toBe(delays.length);
  });

  it("keeps the arrow and its impact ripple out of the accessibility tree", () => {
    const { container } = renderHeadline();

    const impact = container.querySelector("[data-hero-impact]");

    expect(impact).toHaveAttribute("aria-hidden", "true");
  });
});
