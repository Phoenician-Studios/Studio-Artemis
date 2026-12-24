import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import ServicesPage, { metadata } from "@/app/(marketing)/services/page";
import { services } from "@/lib/content/services";

describe("ServicesPage", () => {
  it("has exactly one h1", () => {
    render(<ServicesPage />);

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("explains the six services in order, then everything else", () => {
    const { container } = render(<ServicesPage />);

    expect(
      Array.from(container.querySelectorAll("section")).map(({ id }) => id),
    ).toEqual([...services.map(({ id }) => id), "also-available", "contact"]);
  });

  it("jumps to every service from the top of the page", () => {
    render(<ServicesPage />);
    const contents = screen.getByRole("navigation", { name: "On this page" });

    for (const { id, title } of services) {
      expect(
        within(contents).getByRole("link", { name: title }),
      ).toHaveAttribute("href", `#${id}`);
    }
  });

  it("points local businesses to the website design page", () => {
    render(<ServicesPage />);

    expect(
      screen.getByRole("link", {
        name: "Website design in Jacksonville, Alabama",
      }),
    ).toHaveAttribute("href", "/website-design");
  });

  it("is a public, canonical page", () => {
    expect(metadata.alternates).toEqual({ canonical: "/services" });
  });
});
