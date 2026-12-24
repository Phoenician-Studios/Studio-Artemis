import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import WebsiteDesignPage, {
  metadata,
} from "@/app/(marketing)/website-design/page";
import { isPricingPublished } from "@/lib/pricing/is-pricing-published";

vi.mock("@/lib/pricing/is-pricing-published", () => ({
  isPricingPublished: vi.fn(),
}));

describe("WebsiteDesignPage", () => {
  beforeEach(() => vi.mocked(isPricingPublished).mockResolvedValue(true));

  it("opens with the place, the price and one way to get in touch", async () => {
    render(await WebsiteDesignPage());

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(
      screen.getByRole("heading", { level: 1, name: /Jacksonville, Alabama/ }),
    ).toBeVisible();
    const offer = within(screen.getByRole("region", { name: "What you get" }));
    expect(offer.getByText("$799")).toBeVisible();
    expect(
      offer.getByText(
        "one time for up to 3 pages, plus $9 a month for hosting",
      ),
    ).toBeVisible();
    for (const link of screen.getAllByRole("link", { name: "Contact us" })) {
      expect(link).toHaveAttribute("href", "/contact");
    }
    for (const link of screen.getAllByRole("link", {
      name: "Call (256) 581-1214",
    })) {
      expect(link).toHaveAttribute("href", "tel:+12565811214");
    }
  });

  it("shows only real local work", async () => {
    render(await WebsiteDesignPage());

    expect(
      screen.getAllByRole("article").map((card) => card.textContent),
    ).toEqual([
      expect.stringContaining("Balma Motors"),
      expect.stringContaining("Southeastern Electrical Services"),
    ]);
  });

  it("covers what is included, the steps and the questions", async () => {
    const { container } = render(await WebsiteDesignPage());

    expect(
      Array.from(container.querySelectorAll("section[id]")).map(({ id }) => id),
    ).toEqual(["work", "process", "website-details", "questions", "contact"]);
  });

  it("states no price while the prices are hidden", async () => {
    vi.mocked(isPricingPublished).mockResolvedValue(false);
    const { container } = render(await WebsiteDesignPage());

    expect(
      screen.getByRole("heading", { name: "What your website includes" }),
    ).toBeVisible();
    expect(container).not.toHaveTextContent("$");
  });

  it("never says Jacksonville without Alabama", async () => {
    const { container } = render(await WebsiteDesignPage());
    const copy = `${metadata.title} ${metadata.description} ${container.textContent}`;

    expect(copy).toMatch(/Jacksonville, Alabama/);
    expect(copy).not.toMatch(/Jacksonville(?!, Alabama)/);
  });

  it("is a public, canonical page", () => {
    expect(metadata.alternates).toEqual({ canonical: "/website-design" });
  });
});
