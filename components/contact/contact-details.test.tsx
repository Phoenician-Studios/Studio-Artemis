import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ContactDetails } from "@/components/contact/contact-details";

describe("ContactDetails", () => {
  it.each([
    ["(256) 581-1214", "tel:+12565811214"],
    ["hello@studioartemis.io", "mailto:hello@studioartemis.io"],
  ])("links %s next to an icon", (name, href) => {
    render(<ContactDetails />);

    const link = screen.getByRole("link", { name });
    expect(link).toHaveAttribute("href", href);
    expect(link.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });
});
